# InfraPulse Public Vision — Data Security & Privacy Architecture

---

## 1. Strict Public / Internal Data Boundary

| Sensitive Data Category | Enforcement Mechanism in Module 1 |
|---|---|
| Sequential Internal IDs (`projects.id`, `users.id`) | Public DTOs expose only opaque `INF-PUB-YYYY-NNNNNN` (`publicCode`) and `INF-MED-YYYY-NNNNNN` codes; internal DB UUIDs are excluded from public serializers. |
| Vendor Contracts, Invoices & Banking | Public milestone DTOs omit `VendorAgreement`, `milestoneValue`, vendor names, GST/PAN numbers, and payment approvals. Project budget stays `null` unless `showBudget = true` is explicitly approved. |
| WorkerTrust Identity & Site Logs | `/api/public/v1/overview` and `/projects/{id}/map` exclude `workersOnSiteCount`, worker names/codes, safety incidents, and blocking dependency notes. |
| Internal Staff Emails & Notes | Internal `User` objects, inspector notes, rejection reasons, and audit logs are never mapped into public DTOs. |
| Demonstration vs. Actual Evidence | Seeded showcase items carry `isDemonstration = true` and mandatory `disclosureText` labels (`ILLUSTRATIVE_DIAGRAM`, `APPROVED_ENGINEERING_RENDER`, `AI_GENERATED_VISUALIZATION`); AI illustrations are never presented as field construction photos. |

---

## 2. Frontend Guest Isolation

- `frontend/src/services/api.ts` exports an isolated `publicApiClient` (`withCredentials: false`, zero Authorization Bearer headers, zero refresh token retry interceptors).
- `frontend/src/auth/AuthProvider.tsx` checks `window.location.pathname.startsWith('/public')` during startup and suppresses local development auto-promotion to `DEFAULT_FIELD_OPERATOR` when browsing anonymously, ensuring citizens browse with `user = null` and zero employee permissions.

---

## 3. Infrastructure Protections

- **Method-Level & URL Security:** `SecurityConfig` opens strictly `HttpMethod.GET /api/public/v1/**`; all `/api/v1/public-publications/**` routes enforce JWT + `@PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")` + service-level project manager assignment ownership check (IDOR protection).
- **Rate Limiting:** `PublicRateLimitFilter` enforces a configurable IP request threshold (`app.public-vision.rate-limit-per-minute:240`) with `X-RateLimit-Limit`, `X-RateLimit-Remaining`, HTTP `429`, and `Retry-After` headers.
- **Path Traversal & File Type Guards:** Public binary media streaming (`GET /api/public/v1/media/{code}/content`) rejects any `storageKey` containing `..` or outside approved `project_media_assets` records and returns `X-Content-Type-Options: nosniff`.
