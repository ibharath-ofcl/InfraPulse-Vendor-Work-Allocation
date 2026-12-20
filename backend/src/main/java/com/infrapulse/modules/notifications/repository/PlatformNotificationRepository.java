package com.infrapulse.modules.notifications.repository;

import com.infrapulse.modules.notifications.entity.PlatformNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface PlatformNotificationRepository extends JpaRepository<PlatformNotification, String> {

    Page<PlatformNotification> findByRecipientUserIdOrderByCreatedAtDesc(String recipientUserId, Pageable pageable);

    Page<PlatformNotification> findByRecipientUserIdAndReadAtIsNullOrderByCreatedAtDesc(
        String recipientUserId,
        Pageable pageable
    );

    long countByRecipientUserIdAndReadAtIsNull(String recipientUserId);

    Optional<PlatformNotification> findByRecipientUserIdAndDedupeKey(String recipientUserId, String dedupeKey);

    Optional<PlatformNotification> findByIdAndRecipientUserId(String id, String recipientUserId);

    @Modifying
    @Query("UPDATE PlatformNotification n SET n.readAt = :readAt WHERE n.recipientUserId = :recipientUserId AND n.readAt IS NULL")
    int markAllReadByRecipientUserId(@Param("recipientUserId") String recipientUserId, @Param("readAt") Instant readAt);
}
