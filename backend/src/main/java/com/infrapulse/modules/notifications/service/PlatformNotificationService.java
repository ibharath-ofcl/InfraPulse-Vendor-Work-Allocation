package com.infrapulse.modules.notifications.service;

import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.notifications.dto.PlatformNotificationDto;
import com.infrapulse.modules.notifications.entity.PlatformNotification;
import com.infrapulse.modules.notifications.repository.PlatformNotificationRepository;
import com.infrapulse.observability.InfraPulseMetricsRecorder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class PlatformNotificationService {

    private static final Logger log = LoggerFactory.getLogger(PlatformNotificationService.class);
    private static final long SSE_TIMEOUT_MS = 15 * 60 * 1000L;
    private static final int MAX_EMITTERS_PER_USER = 8;

    private final PlatformNotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private InfraPulseMetricsRecorder metricsRecorder;

    private final ConcurrentHashMap<String, CopyOnWriteArrayList<SseEmitter>> emittersByUser = new ConcurrentHashMap<>();

    public PlatformNotificationService(
        PlatformNotificationRepository notificationRepository,
        UserRepository userRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @Autowired(required = false)
    public void setMetricsRecorder(InfraPulseMetricsRecorder metricsRecorder) {
        this.metricsRecorder = metricsRecorder;
    }

    public SseEmitter subscribe(User user) {
        if (user == null || user.getId() == null) {
            throw new ForbiddenException("Authenticated user required to subscribe to notifications");
        }
        String userId = user.getId();
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MS);

        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>());
        while (list.size() >= MAX_EMITTERS_PER_USER && !list.isEmpty()) {
            SseEmitter oldest = list.remove(0);
            try {
                oldest.complete();
            } catch (Exception ignored) {
            }
        }
        list.add(emitter);

        Runnable cleanup = () -> {
            CopyOnWriteArrayList<SseEmitter> registered = emittersByUser.get(userId);
            if (registered != null) {
                registered.remove(emitter);
                if (registered.isEmpty()) {
                    emittersByUser.remove(userId, registered);
                }
            }
        };
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(ex -> cleanup.run());

        long unread = notificationRepository.countByRecipientUserIdAndReadAtIsNull(userId);
        try {
            emitter.send(SseEmitter.event()
                .name("connected")
                .data(Map.of(
                    "unreadCount", unread,
                    "connectedAt", Instant.now().toString()
                )));
        } catch (Exception ex) {
            cleanup.run();
        }
        return emitter;
    }

    @Scheduled(fixedRate = 25000L)
    public void sendHeartbeats() {
        if (emittersByUser.isEmpty()) {
            return;
        }
        String ts = Instant.now().toString();
        for (Map.Entry<String, CopyOnWriteArrayList<SseEmitter>> entry : emittersByUser.entrySet()) {
            String userId = entry.getKey();
            CopyOnWriteArrayList<SseEmitter> emitters = entry.getValue();
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().name("heartbeat").data(Map.of("ts", ts)));
                } catch (Exception ex) {
                    emitters.remove(emitter);
                }
            }
            if (emitters.isEmpty()) {
                emittersByUser.remove(userId, emitters);
            }
        }
    }

    @Transactional
    public Optional<PlatformNotificationDto> publishToUser(
        String recipientUserId,
        String category,
        String severity,
        String eventType,
        String title,
        String message,
        String referenceType,
        String referenceId,
        String deepLink,
        String dedupeKey
    ) {
        if (recipientUserId == null || recipientUserId.isBlank()) {
            return Optional.empty();
        }
        String normalizedDedupe = normalizeText(dedupeKey, 160);
        if (normalizedDedupe != null) {
            Optional<PlatformNotification> existing =
                notificationRepository.findByRecipientUserIdAndDedupeKey(recipientUserId, normalizedDedupe);
            if (existing.isPresent()) {
                return existing.map(PlatformNotificationDto::fromEntity);
            }
        }

        PlatformNotification entity = new PlatformNotification();
        entity.setRecipientUserId(recipientUserId);
        entity.setCategory(normalizeRequired(category, "SYSTEM", 64));
        entity.setSeverity(normalizeRequired(severity, "INFO", 32));
        entity.setEventType(normalizeRequired(eventType, "SYSTEM_EVENT", 96));
        entity.setTitle(normalizeRequired(title, "Operational Update", 180));
        entity.setMessage(normalizeRequired(message, "New activity recorded in InfraPulse.", 2000));
        entity.setReferenceType(normalizeText(referenceType, 64));
        entity.setReferenceId(normalizeText(referenceId, 64));
        entity.setDeepLink(normalizeText(deepLink, 255));
        entity.setDedupeKey(normalizedDedupe);

        PlatformNotification saved;
        try {
            saved = notificationRepository.save(entity);
        } catch (DataIntegrityViolationException dup) {
            if (normalizedDedupe != null) {
                return notificationRepository.findByRecipientUserIdAndDedupeKey(recipientUserId, normalizedDedupe)
                    .map(PlatformNotificationDto::fromEntity);
            }
            return Optional.empty();
        }

        PlatformNotificationDto dto = PlatformNotificationDto.fromEntity(saved);
        long unreadCount = notificationRepository.countByRecipientUserIdAndReadAtIsNull(recipientUserId);
        if (metricsRecorder != null) {
            metricsRecorder.recordNotificationDelivered("DB_SSE", dto.category());
        }
        scheduleAfterCommit(() -> pushSseNotification(recipientUserId, dto, unreadCount));
        return Optional.of(dto);
    }

    @Transactional
    public int publishToRoles(
        Collection<UserRole> roles,
        String category,
        String severity,
        String eventType,
        String title,
        String message,
        String referenceType,
        String referenceId,
        String deepLink,
        String dedupeKeyPrefix
    ) {
        if (roles == null || roles.isEmpty()) {
            return 0;
        }
        List<User> recipients = userRepository.findByRoleIn(new ArrayList<>(roles));
        int count = 0;
        Set<String> seen = new HashSet<>();
        for (User recipient : recipients) {
            if (recipient.getId() == null || !seen.add(recipient.getId())) {
                continue;
            }
            if (recipient.getStatus() != null && recipient.getStatus() != UserStatus.ACTIVE) {
                continue;
            }
            String userDedupe = dedupeKeyPrefix != null && !dedupeKeyPrefix.isBlank()
                ? dedupeKeyPrefix + ":" + recipient.getId()
                : null;
            Optional<PlatformNotificationDto> published = publishToUser(
                recipient.getId(),
                category,
                severity,
                eventType,
                title,
                message,
                referenceType,
                referenceId,
                deepLink,
                userDedupe
            );
            if (published.isPresent()) {
                count++;
            }
        }
        return count;
    }

    public void publishSafeToUsers(
        Collection<String> userIds,
        String category,
        String severity,
        String eventType,
        String title,
        String message,
        String referenceType,
        String referenceId,
        String deepLink,
        String dedupeKeyPrefix
    ) {
        if (userIds == null || userIds.isEmpty()) {
            return;
        }
        Set<String> unique = new LinkedHashSet<>(userIds);
        for (String userId : unique) {
            if (userId == null || userId.isBlank()) {
                continue;
            }
            try {
                String dedupe = dedupeKeyPrefix != null && !dedupeKeyPrefix.isBlank()
                    ? dedupeKeyPrefix + ":" + userId
                    : null;
                publishToUser(userId, category, severity, eventType, title, message, referenceType, referenceId, deepLink, dedupe);
            } catch (Exception ex) {
                log.warn("Non-blocking notification dispatch failure userId={} eventType={} err={}", userId, eventType, ex.getMessage());
            }
        }
    }

    public void publishSafeToRoles(
        Collection<UserRole> roles,
        String category,
        String severity,
        String eventType,
        String title,
        String message,
        String referenceType,
        String referenceId,
        String deepLink,
        String dedupeKeyPrefix
    ) {
        try {
            publishToRoles(roles, category, severity, eventType, title, message, referenceType, referenceId, deepLink, dedupeKeyPrefix);
        } catch (Exception ex) {
            log.warn("Non-blocking role notification dispatch failure eventType={} err={}", eventType, ex.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getNotificationsForUser(String userId, boolean unreadOnly, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 50);
        PageRequest pageable = PageRequest.of(safePage, safeSize);
        Page<PlatformNotification> resultPage = unreadOnly
            ? notificationRepository.findByRecipientUserIdAndReadAtIsNullOrderByCreatedAtDesc(userId, pageable)
            : notificationRepository.findByRecipientUserIdOrderByCreatedAtDesc(userId, pageable);

        long unreadCount = notificationRepository.countByRecipientUserIdAndReadAtIsNull(userId);
        List<PlatformNotificationDto> items = resultPage.getContent().stream()
            .map(PlatformNotificationDto::fromEntity)
            .toList();

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("items", items);
        payload.put("totalElements", resultPage.getTotalElements());
        payload.put("totalPages", resultPage.getTotalPages());
        payload.put("page", safePage);
        payload.put("size", safeSize);
        payload.put("unreadCount", unreadCount);
        return payload;
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(String userId) {
        return notificationRepository.countByRecipientUserIdAndReadAtIsNull(userId);
    }

    @Transactional
    public PlatformNotificationDto markAsRead(String notificationId, String userId) {
        PlatformNotification notification = notificationRepository.findById(notificationId)
            .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + notificationId));
        if (!Objects.equals(notification.getRecipientUserId(), userId)) {
            throw new ForbiddenException("Cannot access notification belonging to another user");
        }
        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }
        long unreadCount = notificationRepository.countByRecipientUserIdAndReadAtIsNull(userId);
        scheduleAfterCommit(() -> pushUnreadCount(userId, unreadCount));
        return PlatformNotificationDto.fromEntity(notification);
    }

    @Transactional
    public Map<String, Object> markAllAsRead(String userId) {
        int updated = notificationRepository.markAllReadByRecipientUserId(userId, Instant.now());
        scheduleAfterCommit(() -> pushUnreadCount(userId, 0L));
        return Map.of("markedReadCount", updated, "unreadCount", 0L);
    }

    public int getActiveStreamCount(String userId) {
        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.get(userId);
        return list == null ? 0 : list.size();
    }

    private void scheduleAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private void pushSseNotification(String userId, PlatformNotificationDto dto, long unreadCount) {
        CopyOnWriteArrayList<SseEmitter> emitters = emittersByUser.get(userId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }
        Map<String, Object> eventPayload = Map.of(
            "notification", dto,
            "unreadCount", unreadCount
        );
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                    .id(dto.id())
                    .name("notification")
                    .data(eventPayload));
            } catch (Exception ex) {
                emitters.remove(emitter);
            }
        }
        if (emitters.isEmpty()) {
            emittersByUser.remove(userId, emitters);
        }
    }

    private void pushUnreadCount(String userId, long unreadCount) {
        CopyOnWriteArrayList<SseEmitter> emitters = emittersByUser.get(userId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                    .name("unread_count")
                    .data(Map.of("unreadCount", unreadCount)));
            } catch (Exception ex) {
                emitters.remove(emitter);
            }
        }
    }

    private String normalizeRequired(String raw, String fallback, int maxLen) {
        String normalized = normalizeText(raw, maxLen);
        return normalized != null ? normalized : fallback;
    }

    private String normalizeText(String raw, int maxLen) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }
}
