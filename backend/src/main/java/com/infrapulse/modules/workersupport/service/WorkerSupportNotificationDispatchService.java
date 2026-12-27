package com.infrapulse.modules.workersupport.service;

import com.infrapulse.modules.workersupport.entity.WorkerWelfareNotification;
import com.infrapulse.modules.workersupport.enums.WelfareNotificationCategory;
import com.infrapulse.modules.workersupport.repository.WorkerWelfareNotificationRepository;
import com.infrapulse.modules.workertrust.entity.Worker;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;

@Service
public class WorkerSupportNotificationDispatchService {

    private final WorkerWelfareNotificationRepository notificationRepository;

    public WorkerSupportNotificationDispatchService(WorkerWelfareNotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public void sendWorkerNotification(
        Worker worker,
        WelfareNotificationCategory category,
        String title,
        String message,
        String referenceType,
        String referenceId,
        String deepLink,
        String dedupeKey
    ) {
        if (worker == null || worker.getId() == null) {
            return;
        }
        if (dedupeKey != null && !dedupeKey.isBlank()) {
            if (notificationRepository.findByWorkerIdAndDedupeKey(worker.getId(), dedupeKey).isPresent()) {
                return;
            }
        }

        long seq = notificationRepository.getNextNotificationSequence();
        WorkerWelfareNotification n = new WorkerWelfareNotification();
        n.setNotificationCode(String.format("WNTF-%d-%05d", Year.now().getValue(), seq));
        n.setWorker(worker);
        n.setCategory(category);
        n.setTitle(title);
        n.setMessage(message);
        n.setReferenceType(referenceType);
        n.setReferenceId(referenceId);
        n.setDeepLink(deepLink);
        n.setDedupeKey(dedupeKey);

        try {
            notificationRepository.save(n);
        } catch (DataIntegrityViolationException ignored) {
            // Idempotent under concurrent duplicate notifications
        }
    }
}
