package com.infrapulse.observability;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.DistributionSummary;
import io.micrometer.core.instrument.FunctionCounter;
import io.micrometer.core.instrument.FunctionTimer;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.LongTaskTimer;
import io.micrometer.core.instrument.Measurement;
import io.micrometer.core.instrument.Meter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Tag;
import io.micrometer.core.instrument.TimeGauge;
import io.micrometer.core.instrument.Timer;
import org.springframework.boot.actuate.endpoint.annotation.Endpoint;
import org.springframework.boot.actuate.endpoint.annotation.ReadOperation;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Exposes live Micrometer metrics from Spring Boot Actuator at /actuator/prometheus
 * in standard Prometheus text exposition format without requiring external registry downloads.
 */
@Component
@Endpoint(id = "prometheus")
public class PrometheusMetricsEndpoint {

    private static final String PROMETHEUS_CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8";
    private final MeterRegistry meterRegistry;

    public PrometheusMetricsEndpoint(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
    }

    @ReadOperation(produces = PROMETHEUS_CONTENT_TYPE)
    public String scrape() {
        StringBuilder out = new StringBuilder(8192);
        Set<String> declaredHelp = new HashSet<>();

        List<Meter> meters = meterRegistry.getMeters().stream()
            .sorted(Comparator.comparing(m -> m.getId().getName()))
            .toList();

        for (Meter meter : meters) {
            Meter.Id id = meter.getId();
            String baseName = sanitizeMetricName(id.getName());
            List<Tag> tags = id.getTags();

            if (meter instanceof Counter counter) {
                String name = ensureSuffix(baseName, "_total");
                appendHeader(out, declaredHelp, name, id.getDescription(), "counter");
                appendSample(out, name, tags, counter.count());
            } else if (meter instanceof FunctionCounter fnCounter) {
                String name = ensureSuffix(baseName, "_total");
                appendHeader(out, declaredHelp, name, id.getDescription(), "counter");
                appendSample(out, name, tags, fnCounter.count());
            } else if (meter instanceof TimeGauge timeGauge) {
                String name = ensureSuffix(baseName, "_seconds");
                appendHeader(out, declaredHelp, name, id.getDescription(), "gauge");
                appendSample(out, name, tags, timeGauge.value(TimeUnit.SECONDS));
            } else if (meter instanceof Gauge gauge) {
                appendHeader(out, declaredHelp, baseName, id.getDescription(), "gauge");
                appendSample(out, baseName, tags, gauge.value());
            } else if (meter instanceof Timer timer) {
                String name = ensureSuffix(baseName, "_seconds");
                appendHeader(out, declaredHelp, name, id.getDescription(), "summary");
                appendSample(out, name + "_count", tags, timer.count());
                appendSample(out, name + "_sum", tags, timer.totalTime(TimeUnit.SECONDS));
                appendSample(out, name + "_max", tags, timer.max(TimeUnit.SECONDS));
            } else if (meter instanceof FunctionTimer fnTimer) {
                String name = ensureSuffix(baseName, "_seconds");
                appendHeader(out, declaredHelp, name, id.getDescription(), "summary");
                appendSample(out, name + "_count", tags, fnTimer.count());
                appendSample(out, name + "_sum", tags, fnTimer.totalTime(TimeUnit.SECONDS));
            } else if (meter instanceof DistributionSummary summary) {
                appendHeader(out, declaredHelp, baseName, id.getDescription(), "summary");
                appendSample(out, baseName + "_count", tags, summary.count());
                appendSample(out, baseName + "_sum", tags, summary.totalAmount());
                appendSample(out, baseName + "_max", tags, summary.max());
            } else if (meter instanceof LongTaskTimer ltt) {
                String name = ensureSuffix(baseName, "_seconds");
                appendHeader(out, declaredHelp, name, id.getDescription(), "gauge");
                appendSample(out, name + "_active_count", tags, ltt.activeTasks());
                appendSample(out, name + "_duration_sum", tags, ltt.duration(TimeUnit.SECONDS));
            } else {
                appendHeader(out, declaredHelp, baseName, id.getDescription(), "untyped");
                for (Measurement measurement : meter.measure()) {
                    String statSuffix = "_" + sanitizeMetricName(measurement.getStatistic().name().toLowerCase());
                    appendSample(out, baseName + statSuffix, tags, measurement.getValue());
                }
            }
        }
        return out.toString();
    }

    private void appendHeader(
        StringBuilder out,
        Set<String> declaredHelp,
        String metricName,
        String description,
        String promType
    ) {
        if (!declaredHelp.add(metricName)) {
            return;
        }
        String helpText = (description != null && !description.isBlank())
            ? escapeHelp(description)
            : metricName;
        out.append("# HELP ").append(metricName).append(' ').append(helpText).append('\n');
        out.append("# TYPE ").append(metricName).append(' ').append(promType).append('\n');
    }

    private void appendSample(StringBuilder out, String metricName, List<Tag> tags, double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            return;
        }
        out.append(metricName);
        if (tags != null && !tags.isEmpty()) {
            out.append('{');
            boolean first = true;
            for (Tag tag : tags) {
                if (!first) {
                    out.append(',');
                }
                first = false;
                out.append(sanitizeMetricName(tag.getKey()))
                    .append("=\"")
                    .append(escapeLabelValue(tag.getValue()))
                    .append('"');
            }
            out.append('}');
        }
        out.append(' ').append(formatDouble(value)).append('\n');
    }

    private String sanitizeMetricName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "metric";
        }
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            boolean valid = Character.isLetterOrDigit(c) || c == '_' || c == ':';
            if (!valid) {
                sb.append('_');
            } else if (i == 0 && Character.isDigit(c)) {
                sb.append('_').append(c);
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private String ensureSuffix(String name, String suffix) {
        return name.endsWith(suffix) ? name : name + suffix;
    }

    private String escapeHelp(String text) {
        return text.replace("\\", "\\\\").replace("\n", "\\n");
    }

    private String escapeLabelValue(String text) {
        if (text == null) {
            return "";
        }
        return text
            .replace("\\", "\\\\")
            .replace("\"", "\\\"")
            .replace("\n", "\\n");
    }

    private String formatDouble(double value) {
        if (value == Math.rint(value) && Math.abs(value) < 1e15) {
            return Double.toString(value);
        }
        return Double.toString(value);
    }
}
