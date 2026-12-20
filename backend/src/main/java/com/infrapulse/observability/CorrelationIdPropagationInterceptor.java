package com.infrapulse.observability;

import com.infrapulse.security.CorrelationIdFilter;
import org.slf4j.MDC;
import org.springframework.http.HttpRequest;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.util.List;

/**
 * Propagates the request/async MDC correlation ID to downstream FastAPI AI and WorkerKYC services.
 */
public final class CorrelationIdPropagationInterceptor implements ClientHttpRequestInterceptor {

    public static final CorrelationIdPropagationInterceptor INSTANCE = new CorrelationIdPropagationInterceptor();

    private CorrelationIdPropagationInterceptor() {}

    public static void attach(RestTemplate restTemplate) {
        if (restTemplate == null) {
            return;
        }
        List<ClientHttpRequestInterceptor> interceptors = restTemplate.getInterceptors();
        if (!interceptors.contains(INSTANCE)) {
            interceptors.add(INSTANCE);
        }
    }

    @Override
    public ClientHttpResponse intercept(
        HttpRequest request,
        byte[] body,
        ClientHttpRequestExecution execution
    ) throws IOException {
        String correlationId = MDC.get(CorrelationIdFilter.MDC_KEY);
        if (correlationId != null && !correlationId.isBlank()
            && !request.getHeaders().containsKey(CorrelationIdFilter.CORRELATION_HEADER)) {
            request.getHeaders().add(CorrelationIdFilter.CORRELATION_HEADER, correlationId.trim());
        }
        return execution.execute(request, body);
    }
}
