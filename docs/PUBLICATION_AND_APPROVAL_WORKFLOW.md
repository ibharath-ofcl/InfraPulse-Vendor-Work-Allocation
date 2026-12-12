# InfraPulse Public Vision — Internal Publication & Approval Workflow

Internal curation controls live inside **Project Detail** (`frontend/src/components/publicvision/ProjectPublicVisionPanel.tsx`) and are powered by `/api/v1/public-publications/**` (`PublicPublicationAdminController` & `PublicPublicationAdminService`).

---

## 1. Role & Ownership Enforcement

- **`PLATFORM_ADMIN`:** Full curation, approval, publish, unpublish, and archive rights across all projects.
- **`PROJECT_MANAGER`:** Permitted strictly on projects where the user is assigned as `Project.projectManager` or holds an active `ProjectManagerAssignment`. Cross-project access attempts fail server-side with HTTP `403`.
- **`VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`:** Denied HTTP `403` on all `/api/v1/public-publications/**` endpoints.

---

## 2. Publication State Lifecycle

```
DRAFT ──▶ PENDING_REVIEW ──▶ APPROVED ──▶ PUBLISHED ──▶ UNPUBLISHED ──▶ PUBLISHED
  ▲                                            │
  └────────────────────── (revision) ──────────┴────────────▶ ARCHIVED
```

- Every state transition validates non-blank `publicTitle`, `publicSummary`, and `cityLocality` prior to review or public release.
- Transitioning to `UNPUBLISHED` or `ARCHIVED` immediately removes the project and all child milestones, timeline updates, map zones, and binary media URLs from `/api/public/v1/**` (returning HTTP `404`).

---

## 3. Milestone, Timeline & Media Moderation

1. **Milestones (`PUT /api/v1/public-publications/project/{projectId}/milestones/{milestoneId}`):** Toggles individual `ProjectMilestone` visibility and optional sanitized public titles/descriptions without exposing internal contract amounts or vendor identifiers.
2. **Timeline Updates (`POST /api/v1/public-publications/project/{projectId}/timeline`, `PATCH /timeline/{eventId}/visibility`):** Allows managers to publish chronological public milestones, commencements, and advisories with clear source attributions.
3. **Media Provenance (`POST .../media/from-evidence/{evidenceId}`, `POST .../media/upload`, `PATCH /media/{mediaId}/transition`):**
   - Uploaded engineering renders/diagrams validate image MIME types (`image/jpeg`, `image/png`, `image/webp`) and a `8 MB` limit.
   - Newly uploaded or evidence-promoted assets enter `PENDING_REVIEW` and must pass explicit human transition to `APPROVED` / `PUBLISHED` before appearing on Public Vision.
4. **Immutable Audit Logging:** Every profile edit, state transition, milestone toggle, timeline addition, media upload, and moderation decision records a hash-chained `AuditEvent` through `AuditService`.
