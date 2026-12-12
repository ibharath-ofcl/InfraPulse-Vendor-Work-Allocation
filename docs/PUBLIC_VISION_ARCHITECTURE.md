# InfraPulse Public Vision — Technical Architecture & Module 1 Implementation Plan

---

## 1. Repository Discovery Summary

### 1.1 Authentication, Authorization & Guest Isolation
- **Backend (`SecurityConfig.java`, `JwtAuthenticationFilter.java`, `UserRole.java`):**
  - Security operates in stateless session mode (`SessionCreationPolicy.STATELESS`) with JWT Bearer tokens validated before `UsernamePasswordAuthenticationFilter`.
  - Five internal roles exist: `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`.
  - `/api/**` requires authentication by default; `SecurityConfig` explicitly whitelists public routes before `.requestMatchers("/api/**").authenticated()`.
  - **Module 1 Addition:** Add `.requestMatchers(HttpMethod.GET, "/api/public/v1/**").permitAll()` in `SecurityConfig.java` plus a dedicated `PublicRateLimitFilter` enforcing per-IP sliding/fixed-window throttling cleanly returning HTTP `429` JSON responses. All mutating and curation endpoints reside separately under `/api/v1/public-publications/**` protected by `@PreAuthorize` + service-level PM project ownership verification (`Project.projectManager` / `ProjectManagerAssignment`).
- **Frontend (`AuthProvider.tsx`, `api.ts`, `routes/index.tsx`):**
  - `backendClient` attaches `Authorization: Bearer` tokens and `withCredentials: true` (for refresh cookies).
  - **Important Guest-Safety Gap Discovered:** `AuthProvider.restoreSession()` previously fell back to `DEFAULT_FIELD_OPERATOR` on 401 when no token/profile existed in local storage, to support zero-friction local dev previews. When visiting `/public/*`, promoting an anonymous citizen to `DEFAULT_FIELD_OPERATOR` would violate guest isolation.
  - **Fix in Module 1:** When `window.location.pathname.startsWith('/public')`, `AuthProvider` will skip dev auto-promotion if unauthenticated (keeping `user = null`, `permissions = []`), and all public frontend calls will use a clean, credential-free `publicApiClient` (`axios.create({ baseURL: API_BASE_URL, timeout: 10000 })`).

### 1.2 Reusable Internal Domain Entities
1. **`Project` (`projects`):** `id` (internal UUID — NEVER exposed to `/api/public/v1/**`), `projectCode` (human code), `projectName`, `description`, `projectType` (`TELECOM`, `ROAD_INFRASTRUCTURE`, `UTILITY`, `FIBER_OPTIC`, `ELECTRICAL`, `OTHER`), `clientName`, `region`, `state`, `district`, `primaryPincode`, `startDate`, `targetEndDate`, `actualEndDate`, `budget`, `status` (`PLANNED`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `CANCELLED`), `projectManager`.
2. **`WorkZone` (`work_zones`):** `zoneCode`, `zoneName`, `pincode`, `locality`, `district`, `state`, `centerLatitude`, `centerLongitude`, `geofenceRadiusMeters`, `boundaryPolygonJson`, `status` (`AVAILABLE`, `ACTIVE`, `COMPLETED`, `INACTIVE`).
3. **`ProjectMilestone` (`project_milestones`):** `milestoneCode`, `name`, `description`, `sequenceNumber`, `milestoneType`, `plannedStartDate`, `plannedEndDate`, `actualCompletionDate`, `status` (`MilestoneStatus`).
4. **`WorkAssignment` (`work_assignments`):** `assignmentCode`, `workType`, `status`, `plannedStartDate`, `plannedEndDate`, `actualStartDate`, `actualEndDate`.
5. **`WorkEvidence` (`work_evidence`) + `EvidenceStorageService`:** Binary photo storage and preview retrieval + `captureTimestamp`, `description`, `reviewStatus`.
6. **`HumanInspectionReview` (`human_inspection_reviews`):** Tracks review timestamps (`completedAt`, `updatedAt`, `reviewStatus`) used safely for `lastInspectionUpdateAt` without exposing inspector PII or rejection notes.

---

## 2. Database Schema Extension (`V18__public_vision_portal.sql`)

All Module 1 public metadata lives in dedicated tables joined to internal records via foreign keys, leaving existing tables unmodified:

1. **`public_project_profiles`:**
   - `id` (`VARCHAR(36)` PK)
   - `project_id` (`VARCHAR(36)` UNIQUE FK -> `projects(id) ON DELETE CASCADE`)
   - `public_code` (`VARCHAR(64)` UNIQUE, e.g. `INF-PUB-2026-000101` — external API identifier)
   - `publication_status` (`VARCHAR(32)`: `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `PUBLISHED`, `UNPUBLISHED`, `ARCHIVED`)
   - `public_title`, `public_summary`, `public_authority`, `city_locality`, `public_category`
   - `public_status_override` (`VARCHAR(32)` nullable; defaults via deterministic mapping from `Project.status`)
   - `is_featured` (`BOOLEAN`), `featured_rank` (`INTEGER`), `is_demonstration` (`BOOLEAN`)
   - `show_budget` (`BOOLEAN` default `FALSE` — strictly opt-in)
   - `progress_disclosure_note`, `hero_media_code`
   - `submitted_by_user_id`, `approved_by_user_id`, `submitted_at`, `approved_at`, `published_at`, `last_verified_at`
   - `rejection_reason`, `created_at`, `updated_at`
2. **`public_milestone_disclosures`:**
   - Curates which internal `ProjectMilestone` rows are safe to display publicly (`milestone_id` UNIQUE FK -> `project_milestones(id)`), optional `public_title`, `public_description`, `public_status` override, `display_order`, `is_published`, `published_at`.
3. **`public_project_timeline_events`:**
   - Public-safe chronological project events (`ANNOUNCEMENT`, `PLANNING`, `ALLOCATION`, `COMMENCEMENT`, `MILESTONE`, `INSPECTION`, `COMPLETION`, `PUBLIC_UPDATE`) with `event_date`, `title`, `description`, `source_label`, `is_published`.
4. **`project_media_assets`:**
   - `public_media_code` (`VARCHAR(64)` UNIQUE, e.g. `INF-MED-2026-000001`)
   - `public_profile_id` (FK -> `public_project_profiles(id)`), optional `work_evidence_id` (FK -> `work_evidence(id)`), `storage_key` (supports both local storage keys and classpath demo assets cleanly)
   - `media_type`: `ACTUAL_SITE_PHOTO`, `AI_GENERATED_VISUALIZATION`, `APPROVED_ENGINEERING_RENDER`, `APPROVED_3D_MODEL`, `ILLUSTRATIVE_DIAGRAM`
   - `approval_status`: `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `PUBLISHED`
   - `title`, `caption`, `source_label`, `disclosure_text`, `is_demonstration`, `captured_at`, `display_order`, `mime_type`, `file_size_bytes`
   - `created_by_user_id`, `approved_by_user_id`, `approved_at`, `published_at`
5. **Sequence:** `public_project_seq START WITH 1001` (added to both `V18__public_vision_portal.sql` and H2 `INIT=` clauses in `application-local.yml` and `application-test.yml`).

---

## 3. Public API Contracts (`/api/public/v1/**`)

All endpoints return `ApiResponse<T>` (except binary `/content` stream), strictly enforce `publicationStatus == PUBLISHED`, validate `publicId` against safe alphanumeric pattern (`^[A-Za-z0-9_-]{3,64}$`), include `Cache-Control: public, max-age=60`, and return HTTP `404` for nonexistent OR unpublished records (without disclosing internal project existence).

| Method & Path | Response Summary | Privacy / Data Filtering Guarantees |
|---|---|---|
| `GET /api/public/v1/overview` | `PublicOverviewResponse` (computed counts, featured strip, ongoing strip, completed strip, map preview, preview gallery, lastVerifiedTimestamp) | Derived solely from `PUBLISHED` profiles, zones attached to published projects, and `isPublished = true` milestones |
| `GET /api/public/v1/projects` | `Page<PublicProjectCardResponse>` | Filters: `search`, `city`, `pincode`, `category`, `status`, `phase` (`ONGOING`/`COMPLETED`). Sort: `updated_desc`, `started_desc`, `completion_asc`, `name_asc`. Never exposes internal UUIDs, vendors, budgets, or worker counts |
| `GET /api/public/v1/projects/{publicId}` | `PublicProjectDetailResponse` | Full safe overview + summary counts + `lastVerifiedUpdate` + `hasApproved3dModel` (`false` in Module 1 unless an approved 3D asset exists) |
| `GET /api/public/v1/projects/{publicId}/progress` | `PublicProgressResponse` | Computed percentage + breakdown + explicit measurement basis notice (`"Derived from verified published milestones; no arbitrary estimates"`) + `lastInspectionUpdateAt` |
| `GET /api/public/v1/projects/{publicId}/milestones` | `List<PublicMilestoneResponse>` | Only `isPublished = true` milestone disclosures sorted by `displayOrder`/`sequenceNumber`; omits contract values, vendor IDs, and internal approvers |
| `GET /api/public/v1/projects/{publicId}/timeline` | `List<PublicTimelineEventResponse>` | Only `isPublished = true` public timeline events sorted chronologically |
| `GET /api/public/v1/projects/{publicId}/media` | `List<PublicMediaItemResponse>` | Optional `mediaType` filter; returns only `PUBLISHED` media with mandatory `sourceLabel` & `disclosureText` + `/api/public/v1/media/{publicMediaCode}/content` URL |
| `GET /api/public/v1/projects/{publicId}/models` | `List<PublicModelSummaryResponse>` | Read-only stub/contract for Module 3: returns only approved `APPROVED_3D_MODEL` items (`[]` when none exist) |
| `GET /api/public/v1/projects/{publicId}/map` | `List<PublicMapZoneResponse>` | Project-scoped safe `WorkZone` coordinates/polygons + public zone status (`ACTIVE`/`COMPLETED`/`PLANNED`) — explicitly strips `assignedVendorName`, `workersOnSiteCount`, `openIncidentsCount`, `blockingReason` |
| `GET /api/public/v1/media/{publicMediaCode}/content` | Binary image stream (`ResponseEntity<Resource>`) | Only streams media whose `approvalStatus == PUBLISHED` AND parent profile `publicationStatus == PUBLISHED`; rejects path traversal & unapproved keys with `404` |

---

## 4. Internal Publication Workflow (`/api/v1/public-publications/**`)

Protected by Spring Security + service-layer authorization:
- **`PLATFORM_ADMIN`:** Global access to view/edit/submit/approve/publish/unpublish/archive any project's Public Vision profile, milestone disclosures, timeline events, and media items.
- **`PROJECT_MANAGER`:** Access restricted strictly to projects where the caller is the assigned manager (`Project.projectManager` or active `ProjectManagerAssignment`); other PMs receive HTTP `403`.
- **`VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`:** Denied HTTP `403` on all `/api/v1/public-publications/**` routes.
- **State Machine Validation:**
  - `DRAFT` -> `PENDING_REVIEW` -> `APPROVED` -> `PUBLISHED` -> `UNPUBLISHED` / `ARCHIVED`
  - (`APPROVED` / `UNPUBLISHED` -> `PUBLISHED`; `PUBLISHED` -> `UNPUBLISHED` / `ARCHIVED`; any non-archived -> `DRAFT` on revision request).
  - Publishing requires non-blank `publicTitle`, `publicSummary`, `cityLocality`, and `lastVerifiedAt` stamp.
  - Every action writes an immutable `AuditEvent` via `AuditService`.

---

## 5. Security, Privacy & Threat Mitigations (Module 1)

1. **IDOR & Enumeration Prevention:** Public endpoints accept ONLY opaque `publicCode` (`INF-PUB-YYYY-NNNNNN`) and return uniform `404 Resource not found` for missing, DRAFT, UNPUBLISHED, or ARCHIVED projects.
2. **PII / Commercial Secret Stripping:** No DB entities returned; dedicated DTOs omit `users.email`, `users.phone`, `Vendor` details, `Worker` records, `budget` (unless explicitly opted in), `FinancialTransaction`, and internal audit logs.
3. **Path Traversal & Arbitrary File Read Defense:** `media/{publicMediaCode}/content` resolves strictly through whitelisted `project_media_assets` DB rows (rejecting `..`, unapproved items, or non-image MIME types).
4. **Abuse & Rate Limiting:** `PublicRateLimitFilter` enforces a configurable IP request cap (e.g., 120 req/min on `/api/public/v1/**`, returning `429 Too Many Requests` + `Retry-After`) while allowing high headroom for legitimate directory/detail browsing.
5. **Untrusted Text / XSS Mitigation:** React auto-escapes rendered fields, and existing `escapeHtml()` in `WorkZoneMap.tsx` protects Leaflet popups.

---

## 6. Module 1 Testing Strategy

- **Backend (`PublicVisionModule1IntegrationTest.java`):**
  - MockMvc full Spring context tests covering:
    1. Anonymous `GET /api/public/v1/overview`, `/projects`, `/{publicId}`, `/progress`, `/milestones`, `/timeline`, `/media`, `/models`, `/map`, `/media/{code}/content`.
    2. Unpublished (`DRAFT`, `PENDING_REVIEW`, `UNPUBLISHED`) project returns `404` across all public endpoints and `/media/{code}/content`.
    3. Response JSON assertions confirming zero internal fields (`vendorName`, `email`, `workerId`, `bankAccount`, internal `budget`).
    4. Filter & sort verification (`city`, `pincode`, `category`, `phase`, `search`, `sort`).
    5. Rate-limit verification (`429` returned beyond threshold) without starving normal test flows.
    6. Authorization verification: `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER` get `403` on `/api/v1/public-publications/**`; unassigned `PROJECT_MANAGER` gets `403` (IDOR check); Admin & assigned PM succeed through full `DRAFT -> PENDING_REVIEW -> APPROVED -> PUBLISHED -> UNPUBLISHED` lifecycle with `AuditEvent` assertions.
- **Full Backend Regression:** `mvn -f backend/pom.xml test` (`187` existing tests + new Module 1 suite).
- **Frontend Unit & Build Verification:** `tsc --noEmit`, `npm --prefix frontend test -- --run` (including new `publicVision.test.ts`), `npm --prefix frontend run build`.
- **AI Service Regression:** `ai-service/.venv/bin/pytest ai-service/tests -v`.
- **Browser E2E & Mobile Verification:** Headless Chromium across desktop (`1440x950`) & mobile (`360x800`, `390x844`) in Light & Dark modes, verifying Login -> Explore Public Projects -> Landing -> Directory filters/sorts -> Project Detail (progress, milestones, media disclosure labels, timeline, map, absence of 3D button when no model exists), unpublished 404 handling, Admin/PM publication tab, and internal login regression.
