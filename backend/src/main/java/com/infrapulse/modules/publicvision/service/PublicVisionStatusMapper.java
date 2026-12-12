package com.infrapulse.modules.publicvision.service;

import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.publicvision.entity.PublicMilestoneDisclosure;
import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import com.infrapulse.modules.workzone.enums.ZoneStatus;

import java.time.LocalDate;

public final class PublicVisionStatusMapper {

    private PublicVisionStatusMapper() {}

    public static PublicProjectStatus resolveProjectStatus(PublicProjectProfile profile) {
        if (profile.getPublicStatusOverride() != null) {
            return profile.getPublicStatusOverride();
        }
        Project project = profile.getProject();
        if (project == null || project.getStatus() == null) {
            return PublicProjectStatus.PLANNED;
        }
        ProjectStatus status = project.getStatus();
        return switch (status) {
            case PLANNED -> PublicProjectStatus.PLANNED;
            case ACTIVE -> {
                LocalDate target = project.getTargetEndDate();
                if (target != null && target.isBefore(LocalDate.now())) {
                    yield PublicProjectStatus.DELAYED;
                }
                yield PublicProjectStatus.IN_PROGRESS;
            }
            case COMPLETED -> PublicProjectStatus.COMPLETED;
            case ON_HOLD, CANCELLED -> PublicProjectStatus.ON_HOLD;
        };
    }

    public static PublicProjectStatus resolveMilestoneStatus(PublicMilestoneDisclosure disclosure) {
        if (disclosure.getPublicStatusOverride() != null) {
            return disclosure.getPublicStatusOverride();
        }
        ProjectMilestone m = disclosure.getMilestone();
        if (m == null || m.getStatus() == null) {
            return PublicProjectStatus.PLANNED;
        }
        MilestoneStatus st = m.getStatus();
        return switch (st) {
            case DRAFT, SCHEDULED -> PublicProjectStatus.PLANNED;
            case IN_PROGRESS, VERIFICATION_FAILED -> {
                if (m.getPlannedEndDate() != null && m.getPlannedEndDate().isBefore(LocalDate.now())) {
                    yield PublicProjectStatus.DELAYED;
                }
                yield PublicProjectStatus.IN_PROGRESS;
            }
            case PENDING_VERIFICATION -> PublicProjectStatus.AWAITING_INSPECTION;
            case ELIGIBLE_FOR_PAYMENT, PAYMENT_REQUESTED, PAYMENT_APPROVED, PARTIALLY_PAID, PAID -> {
                if (st == MilestoneStatus.PAID || m.getActualCompletionDate() != null) {
                    yield PublicProjectStatus.COMPLETED;
                }
                yield PublicProjectStatus.APPROVED;
            }
            case ON_HOLD, CANCELLED -> PublicProjectStatus.ON_HOLD;
        };
    }

    public static boolean isMilestoneDelayed(ProjectMilestone m, PublicProjectStatus resolvedStatus) {
        if (resolvedStatus == PublicProjectStatus.DELAYED) {
            return true;
        }
        if (resolvedStatus == PublicProjectStatus.COMPLETED || resolvedStatus == PublicProjectStatus.APPROVED) {
            return false;
        }
        return m != null && m.getPlannedEndDate() != null && m.getPlannedEndDate().isBefore(LocalDate.now());
    }

    public static PublicProjectStatus resolveZoneStatus(ZoneStatus status) {
        if (status == null) {
            return PublicProjectStatus.PLANNED;
        }
        return switch (status) {
            case AVAILABLE -> PublicProjectStatus.PLANNED;
            case ACTIVE -> PublicProjectStatus.IN_PROGRESS;
            case COMPLETED -> PublicProjectStatus.COMPLETED;
            case INACTIVE -> PublicProjectStatus.ON_HOLD;
        };
    }
}
