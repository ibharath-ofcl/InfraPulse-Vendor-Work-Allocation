package com.infrapulse.modules.commandcenter.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically synchronizes Command Center operational alerts outside GET request paths.
 */
@Component
@ConditionalOnProperty(prefix = "app.command-center", name = "alert-sync-enabled", havingValue = "true", matchIfMissing = true)
public class CommandCenterAlertScheduler {

    private static final Logger log = LoggerFactory.getLogger(CommandCenterAlertScheduler.class);

    private final CommandCenterService commandCenterService;

    public CommandCenterAlertScheduler(CommandCenterService commandCenterService) {
        this.commandCenterService = commandCenterService;
    }

    @Scheduled(initialDelay = 45_000, fixedDelayString = "${app.command-center.alert-sync-interval-ms:120000}")
    public void scheduledSync() {
        try {
            int count = commandCenterService.synchronizeAlertsExplicit();
            log.debug("Scheduled Command Center alert synchronization completed: {} alert(s)", count);
        } catch (Exception ex) {
            log.warn("Scheduled Command Center alert synchronization skipped: {}", ex.getMessage());
        }
    }
}
