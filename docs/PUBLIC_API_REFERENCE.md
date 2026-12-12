# InfraPulse Public Vision — Read-Only Public API Reference (Module 1)

All public endpoints are mounted under `/api/public/v1`, accept `GET` requests without authentication, return structured `ApiResponse<T>` envelopes via DTOs, set `Cache-Control: max-age=60, public` (`max-age=300` on binary media content), and are protected per-IP by `PublicRateLimitFilter` (`app.public-vision.rate-limit-per-minute:240`).

Identifiers use validated opaque public codes matching `^[A-Za-z0-9_-]{3,64}$`. Malformed identifiers return HTTP `400`; nonexistent, `DRAFT`, `UNPUBLISHED`, or `ARCHIVED` records uniformly return HTTP `404`.

---

## 1. Public Discovery Endpoints (`PublicPortalController`)

### `GET /api/public/v1/overview`
Returns aggregated public summary data computed exclusively from `PUBLISHED` projects:
- `stats`: `totalPublishedProjects`, `ongoingProjects`, `completedProjects`, `publishedWorkZones`, `verifiedMilestones`, `lastVerifiedAt`
- `featuredProjects`: up to 4 featured `PublicProjectCardResponse` entries
- `ongoingProjects`: up to 4 non-completed cards
- `completedProjects`: up to 4 completed cards
- `mapPreviewZones`: up to 40 safe `PublicMapZoneResponse` entries (coordinates & polygons without vendor, worker, incident, or lock metadata)
- `previewMedia`: up to 8 approved public images (excluding 3D models) with mandatory source provenance
- `availableCategories`, `availableCities`, `hasApproved3dModels`

### `GET /api/public/v1/projects`
Paginated directory lookup across published projects.
- **Query Params:** `search`, `city`, `pincode`, `category`, `status` (`PLANNED|IN_PROGRESS|AWAITING_INSPECTION|APPROVED|COMPLETED|ON_HOLD|DELAYED`), `phase` (`ONGOING|COMPLETED`), `sort` (`updated_desc|started_desc|completion_asc|name_asc`), `page` (default `0`), `size` (default `9`, capped at `50`).
- **Response:** `Page<PublicProjectCardResponse>`

### `GET /api/public/v1/projects/{publicId}`
Full safe project profile including `progress`, `publishedWorkZonesCount`, `publishedMediaCount`, `hasApproved3dModel`, and conditional `approvedPublicBudget` (null unless `showBudget = true` on `public_project_profiles`).

### `GET /api/public/v1/projects/{publicId}/progress`
Returns `PublicProgressResponse` separating verified milestone progress, work-zone counts, delayed count, `lastInspectionUpdateAt`, `lastPublishedUpdateAt`, and explicit `measurementBasis`. Never invents completion percentages when milestone disclosure data is unavailable (`overallProgressPercent: null`, `progressAvailable: false`).

### `GET /api/public/v1/projects/{publicId}/milestones`
Returns ordered `List<PublicMilestoneResponse>` containing only `PublicMilestoneDisclosure` items marked `isPublished = true`.

### `GET /api/public/v1/projects/{publicId}/timeline`
Returns ordered `List<PublicTimelineEventResponse>` containing only `isPublished = true` project events.

### `GET /api/public/v1/projects/{publicId}/media`
Optional query param `mediaType` (`ACTUAL_SITE_PHOTO|AI_GENERATED_VISUALIZATION|APPROVED_ENGINEERING_RENDER|ILLUSTRATIVE_DIAGRAM`). Returns only `PUBLISHED` visuals with explicit `sourceLabel`, `disclosureText`, `demonstration` flag, and `/api/public/v1/media/{mediaCode}/content` URL.

### `GET /api/public/v1/projects/{publicId}/models`
Read-only Module 3 compatibility endpoint returning `List<PublicModelSummaryResponse>` filtered to `APPROVED_3D_MODEL` assets in `PUBLISHED` approval status (`[]` when no approved 3D model exists).

### `GET /api/public/v1/projects/{publicId}/map`
Returns safe `List<PublicMapZoneResponse>` attached to the published project (`zoneCode`, `zoneName`, `pincode`, `locality`, `district`, `state`, `publicStatus`, coordinates, boundary GeoJSON polygon).

### `GET /api/public/v1/media/{publicMediaCode}/content`
Streams approved public binary image resources cleanly with `X-Content-Type-Options: nosniff`. Strictly verifies `approvalStatus == PUBLISHED` and parent profile `publicationStatus == PUBLISHED`, rejecting path traversal and unapproved storage keys with HTTP `404`.
