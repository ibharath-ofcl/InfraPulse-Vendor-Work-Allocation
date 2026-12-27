# InfraPulse AI — Worker Support & Welfare Module: System Audit & Architecture Plan

**Branch:** `feature/worker-support-welfare`  
**Phase:** Phase 1 — Repository Audit & Architecture Planning (Pre-Implementation Stop Gate)  
**Target Tagline:** *Essential Services. Government Benefits. Better Lives.*  

---

## 1. Executive Audit Summary

InfraPulse AI is an integrated infrastructure operations platform built with a **React 18 + Vite 6 + TypeScript + Tailwind CSS + Framer Motion** frontend, a **Spring Boot 3.3.5 (Java 21)** backend backed by **PostgreSQL 16 + PostGIS 3.4** (`Flyway` migrations `V1`–`V24`, plus isolated `H2` test/local profiles), and two modular **FastAPI** services (`ai-service` on `:8000` and `worker-kyc` on `:8001`).

A direct audit of the codebase establishes four architectural constraints that govern the **Worker Support & Welfare** module:

1. **Five Operational Portals Only:** `UserRole.java` defines exactly five platform operator roles (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`). Worker Support must **not** create a sixth administrative portal. Instead, it will add a **Worker Self-Service Experience** inside existing WorkerTrust identity verification plus portal-integrated welfare monitoring across all five existing portals.
2. **Existing Maps Stack Is Leaflet + OpenStreetMap:** Zero Google Maps, Mapbox, or MapTiler keys or SDKs exist in the codebase. `WorkZoneMap.tsx` and `workZoneMap.test.ts` explicitly rely on `leaflet` (`^1.9.4`) and OpenStreetMap raster tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) with CARTO Voyager fallback. **Worker Support will strictly extend Leaflet + OpenStreetMap (with Overpass/Nominatim/OSRM backend-proxied services and DB caching) rather than introducing a second map provider.**
3. **Worker-to-User Identity Separation:** Rows in `workers` (`V14__workertrust_module.sql`) do not have `users` accounts or passwords. A scoped self-service authentication bridge is needed so registered workers can access `/worker-support/**` cleanly using their verified WorkerTrust identity (`worker_code` + registered phone/OTP/QR/passcode flow) without gaining access to internal `/api/v1/**` operator endpoints.
4. **Honest External Data & Zero Fabrication:** Nearby essential facilities, road routing, and government welfare schemes change independently of InfraPulse. Every external record (Overpass/OSM POIs, OSRM routes, Central/State welfare schemes) must store provenance (`data_provider`, `source_url`, `last_verified_at`, `verification_status`), enforce schema versioning, fall back transparently when offline or rate-limited, and never fabricate prices, bed/room availability, travel durations, or fake `%` AI eligibility scores.

---

## 2. Existing Repository Architecture Audit

### 2.1 Frontend Architecture (`frontend/`)
| Layer | Inspected Implementation | Observations & Reuse Points |
|---|---|---|
| Framework & Tooling | `package.json`: React `18.3.1`, Vite `6.4.1`, TS `5.6.3`, Tailwind `3.4.15`, Framer Motion `15.0.2`, Axios `1.7.9`, Lucide `0.460.0`, Vitest `4.1.12` | Fast modular build; responsive Tailwind design tokens and liquid-glass UI primitives already established. |
| Routing & Guards | `src/routes/index.tsx` (`ProtectedRoute`, `RoleGuard`, `PermissionGuard`) | Public routes under `/login`, `/unauthorized`, `/public/*`; authenticated routes under `/`. Worker Support can be mounted cleanly under `/worker-support/*` with a dedicated `WorkerSupportGuard` + operator view links from WorkerTrust. |
| Sidebar & Portals | `src/components/layout/AppSidebar.tsx`, `src/pages/workertrust/WorkerTrustDashboardPage.tsx` | Collapsible role-based sidebar categories and a 16-tab WorkerTrust workspace already wired across roles. Operator welfare controls (facilities, checklists, grievance resolution, scheme verification) belong inside existing portal navigation—no 6th admin portal. |
| Localization (`i18n`) | `src/i18n/indianLanguages.ts`, `localeLoader.ts`, `DomTranslationObserver.tsx`, `locales/ta.ts`–`ur.ts` | 23 Indian languages configured (`en`, `ta`, `te`, `hi`, `ml`, `kn`, etc.). **Gap:** Existing dictionaries (`ta.ts` ~139 lines) contain admin/portal chrome only, and automatic DOM node translation is unsuitable for legal welfare eligibility rules or financial benefits. Reviewed scheme translations and explicit worker UX copy are required. |
| Nginx Security Headers | `frontend/nginx.conf` | `CSP` allows OSM and CARTO tile origins; `Permissions-Policy` allows `camera=(self), geolocation=(self)` but explicitly locks `microphone=()`. Optional browser voice input requires gating on browser support/permissions or relaxing `microphone=(self)`. |
| CI Quality Gates | `.github/workflows/ci.yml` | Blocks `window.alert/confirm/prompt` and imports from `data/mock|fallback`. All UI feedback must use custom dialogs/toasts and real backend APIs. |

### 2.2 Backend Architecture (`backend/`)
| Layer | Inspected Implementation | Observations & Reuse Points |
|---|---|---|
| Core Runtime | `pom.xml`: Spring Boot `3.3.5`, Java `21`, `jjwt 0.12.6`, `metadata-extractor` | Standard controller-service-repository layering under `com.infrapulse.modules.*` wrapped in `ApiResponse<T>`. |
| Databases & Profiles | `docker-compose.yml` (`postgis/postgis:16-3.4-alpine`), `application-local.yml`, `application-prod.yml`, `application-local-h2.yml`, `application-test-seeded.yml` | Flyway `V1`–`V24` run against PostgreSQL with `hibernate.ddl-auto: validate`. Isolated tests use H2 `MODE=PostgreSQL` with `ddl-auto: create-drop` and `INIT=CREATE SEQUENCE IF NOT EXISTS ...`. **Any sequence introduced in `V25` must also be declared in the H2 `INIT` strings in `application-local-h2.yml` and `application-test-seeded.yml`.** |
| Security & Multi-Tenancy | `SecurityConfig.java`, `JwtAuthenticationFilter.java`, `JwtTokenProvider.java`, `TenantAccessGuard.java` | Stateless JWT bearer auth using `CustomUserDetailsService.loadUserById`. `TenantAccessGuard` enforces strict per-vendor and per-PM scoping. |
| WorkerTrust & Video KYC | `Worker.java`, `WorkerProjectAssignment.java`, `WorkerQrCredential.java`, `WorkerShiftJwtProvider.java`, `WorkerAuthorizationService.java`, `V14`, `V16`, `V19`, `V20` | Rich worker identity, consent, project/zone assignment, shift authorization, and QR issuance already exist (`worker_code`, `mobile_number`, `current_status`, `job_role`, `address_summary`). **`workers` are not `users` rows** (`User.java` is operator-only). |
| Work Zones & Geofencing | `WorkZone.java`, `GeofenceVerificationService.java`, `WorkZoneRepository.java`, `V4`, `V13` | `work_zones` stores `pincode`, `locality`, `district`, `state`, `center_latitude`, `center_longitude`, `geofence_radius_meters`, and `boundary_polygon_json` (EPSG:4326). Direct source for assigned construction site coordinates. |
| Notifications | `PlatformNotification.java`, `PlatformNotificationService.java` (`V24`), `WorkerNotification.java` (`V14`) | `PlatformNotificationService` delivers SSE + persistent deduplicated notifications to `users`. `WorkerNotification` FKs `recipient_user_id` to `users(id)` (`NOT NULL`). Direct worker-targeted welfare alerts therefore need a dedicated `worker_welfare_notifications` table keyed by `worker_id`. |
| File Storage & Audit | `FileRegistryService.java` (`stored_file_objects`), `WorkerDocumentStorageService.java`, `V22`, `V23` (`audit_seq`) | Reusing `FileRegistryService` and AES-GCM encrypted storage for any facility verification attachments or welfare grievance photos preserves centralized provenance and `audit_seq` auditability. |

### 2.3 Python AI Service (`ai-service/`)
| Component | Inspected Implementation | Observations & Reuse Points |
|---|---|---|
| FastAPI Server | `ai-service/app/main.py`, `api/intelligence.py`, `core/config.py`, `requirements.txt`, `Dockerfile` | Python `3.11-slim` FastAPI running on `:8000` (`PORT=8000`, `AI_SERVICE_URL`), lightweight dependencies (`fastapi`, `pydantic`, `opencv-python-headless`, `Pillow`, `httpx`). |
| Existing Grounded AI Pattern | `smartbid_intelligence_service.py` | Zero external LLM API keys in `.env.example` or `requirements.txt`. Existing SmartBid intelligence implements deterministic structured extraction and honest manual-review flags rather than calling external generative black boxes. Worker Welfare Assistant should follow the same retrieval-grounded synthesis model (with optional external LLM toggle only if explicitly configured, plus Spring Boot rule-based fallback). |

---

## 3. Existing Maps API & Spatial Reuse Plan

### 3.1 Confirmed Existing Provider
- **Library:** `leaflet` (`^1.9.4`) with `@types/leaflet` (`^1.9.22`)
- **Primary Tile Server:** `https://tile.openstreetmap.org/{z}/{x}/{y}.png` (`WorkZoneMap.tsx`)
- **Fallback Tile Server:** CARTO Voyager raster tiles
- **Enforced Policy:** `frontend/src/tests/workZoneMap.test.ts` explicitly asserts OpenStreetMap endpoints and bans Google Maps (`googleapis`) and Mapbox (`mapbox`). No Google Maps, Mapbox, MapTiler, or proprietary routing/places API keys are present in the repository.

### 3.2 Reusable Frontend Components & Utilities
1. `frontend/src/components/maps/WorkZoneMap.tsx`: Leaflet container lifecycle, `L.map`, OSM/CARTO tile fallback logic, `ResizeObserver`, `L.circle` geofence rings, `L.geoJSON` polygon boundaries, SVG `DivIcon` markers, accessible dark-mode/RTL CSS hooks (`frontend/src/styles/index.css`).
2. `frontend/src/utils/mapGeometry.ts`: `GeoBounds`, `ZoneClusterGroup`, `filterZonesInViewport`, `clusterZonesForZoom`, Haversine/bounding-box geometry math.

### 3.3 Gap Analysis & Extension Plan (Strictly Within OSM / Leaflet Stack)
| Missing Capability | Planned Addition (No Second Map SDK) |
|---|---|
| **Nearby Essential Places Discovery** | Implement `WorkerSupportFacilityService` (Spring Boot) integrating **OSM Overpass API** + **Nominatim** behind backend HTTP caching, debounced bounding-box/radius queries (`1/3/5/10 km` + custom radius), rate-limit protection, and PostgreSQL `essential_facilities` persistence. Deduplicates using `(data_provider, provider_place_id)` and spatial/name similarity. When external Overpass is offline/rate-limited, serves verified DB facilities with transparent status (`LAST_SYNCED_DB_FALLBACK`). |
| **Route Calculation & Polyline Preview** | Implement `WorkerSupportRoutingService` (Spring Boot) integrating **OSRM (`router.project-osrm.org` or configurable `OSRM_BASE_URL`)** supporting `walking` and `driving` profiles, returning real GeoJSON route geometry, route distance (`meters`), and duration (`seconds`). **Honest Fallback:** If OSRM is unreachable/rate-limited, returns straight-line Haversine distance explicitly flagged `route_mode = HAVERSINE_STRAIGHT_LINE_FALLBACK` with `duration_seconds = null` (never fabricating road ETA). |
| **Reusable `WorkerSupportMap.tsx` Wrapper** | Built strictly on `leaflet` + shared OSM/CARTO tile constants & `mapGeometry.ts` helpers (NOT duplicating tile configs or adding another map engine). Displays construction site marker, permitted work-zone polygon/geofence, category-specific color-coded & zoomed/clustered facility markers (Food, Accommodation, Healthcare, Drinking Water, Sanitation, Govt CSC/e-Sevai, Education), route polyline overlay, and map/list switcher. |
| **External Map App Handoff** | Generates **official OpenStreetMap Directions deep-links** (`https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=lat1%2Clng1%3Blat2%2Clng2`) and **device `geo:` URIs** (`geo:lat,lng?q=lat,lng(name)`) for installed map apps on mobile without hardcoding proprietary Google/Apple navigation dependencies. |

---

## 4. Worker Access Without a Sixth Administrative Portal

### 4.1 Design Principles
- `UserRole.java` **keeps its exact 5 enum constants**. No `WORKER` portal is added to the enterprise admin sidebar (`AppSidebar.tsx`), and no worker login button impersonates an operator portal.
- Workers access a lightweight, mobile-first **InfraPulse Worker Support** experience via `/worker-support/*` (accessible from an intentional *"Worker Support & Welfare"* tab/drawer inside WorkerTrust and a dedicated mobile entry link on `/login` alongside *"Public Vision"* — labeled clearly as **Worker Self-Service Access**, not a 6th operational portal).

### 4.2 Worker Self-Service Authentication Bridge
1. **Verified Worker Identity Check:** A worker authenticates against existing `workers` + `worker_vendor_associations` + `worker_project_assignments` records using `worker_code` + registered `mobile_number` (plus configurable verification challenge / OTP simulation for local dev or supervisor-issued signed access pass QR / shift token reference).
2. **Rejection Rules:** Rejected immediately if `archived = true`, `current_status` is suspended/revoked/deactivated, or an active record in `worker_access_suspensions` exists.
3. **Scoped Token (`WORKER_SUPPORT`):** Issued as a signed HMAC JWT via `JwtTokenProvider` (with claim `tokenType = WORKER_SUPPORT`, `workerId`, `workerCode`) or validated in a dedicated `WorkerSupportAuthResolver` filter before `TenantAccessGuard`. Authorities are restricted exclusively to `ROLE_WORKER_SUPPORT` with `/api/v1/worker-support/**` scope—completely isolated from `/api/v1/projects`, `/api/v1/smartbid`, `/api/v1/finance`, `/api/v1/audit`, and other workers' biometrics/KYC documents.
4. **Authorized Operator Read/Manage Access:** `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, and `FINANCE_OFFICER` retain scoped access (filtered by `TenantAccessGuard`) to manage curated local facilities, resolve facility issue reports, verify welfare schemes, and record worksite welfare checklists inside existing WorkerTrust tabs.

---

## 5. Proposed Database Schema Changes (`V25__worker_support_and_welfare.sql`)

All new tables use existing project conventions (`VARCHAR(36)` UUID keys, `TIMESTAMP WITH TIME ZONE`, `NUMERIC` amounts/coordinates, `TEXT` JSON columns so both **PostgreSQL 16 + PostGIS** and **H2 `MODE=PostgreSQL` CI test suites** migrate and execute identically) with foreign keys to existing `workers`, `projects`, `work_zones`, `vendors`, `users`, and `stored_file_objects`.

### 5.1 New Sequences (also mirrored in `application-local-h2.yml` & `application-test-seeded.yml`)
- `facility_seq` (`FAC-1001`)
- `facility_issue_seq` (`WISS-1001`)
- `scheme_seq` (`SCH-1001`)
- `checklist_seq` (`WCHK-1001`)
- `welfare_notif_seq` (`WNTF-1001`)

### 5.2 Proposed Tables
1. **`essential_facilities`**: `id`, `facility_code` (unique), `name`, `category` (`FOOD`, `ACCOMMODATION`, `HEALTHCARE`, `DRINKING_WATER`, `SANITATION_REST`, `GOVT_ASSISTANCE`, `EDUCATION`), `sub_category`, `ownership_type` (`GOVERNMENT`, `PRIVATE`, `NGO`, `COMMUNITY`, `UNKNOWN`), `description`, `address_line`, `locality`, `district`, `state`, `pincode`, `latitude` (`NUMERIC(10,6)`), `longitude` (`NUMERIC(10,6)`), `price_range_label`, `price_min_inr`, `price_max_inr`, `vegetarian_option`, `non_vegetarian_option`, `operating_hours`, `contact_phone`, `emergency_phone`, `provider_rating`, `provider_review_count`, `availability_status` (`UNKNOWN`, `CONFIRMED_AVAILABLE`, `LIMITED`, `UNAVAILABLE`), `availability_confirmed_by_provider`, `data_provider` (`OSM_OVERPASS`, `ADMIN_CURATED`, `STATE_DIRECTORY`, `VENDOR_VERIFIED`), `provider_place_id`, `source_url`, `verification_status` (`VERIFIED`, `UNVERIFIED`, `NEEDS_VERIFICATION`, `FLAGGED_UNSAFE`, `OUT_OF_SERVICE`), `verified_by_user_id` (`FK -> users`), `last_verified_at`, `created_at`, `updated_at`, unique constraint on `(data_provider, provider_place_id)`.
2. **`facility_issue_reports`**: `id`, `issue_code` (unique), `facility_id` (`FK -> essential_facilities`), `reported_by_worker_id` (`FK -> workers`), `reported_by_user_id` (`FK -> users`), `project_id` (`FK -> projects`), `work_zone_id` (`FK -> work_zones`), `issue_type` (`UNSAFE_WATER`, `NON_FUNCTIONAL`, `CLOSED_PERMANENTLY`, `WRONG_LOCATION`, `OVERPRICED`, `HYGIENE_CONCERN`, `EMERGENCY_HAZARD`, `OTHER`), `severity` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `description`, `evidence_file_id` (`FK -> stored_file_objects`), `status` (`OPEN`, `IN_REVIEW`, `RESOLVED`, `DISMISSED`), `resolution_notes`, `resolved_by_user_id` (`FK -> users`), `created_at`, `resolved_at`.
3. **`worker_saved_facilities`**: `id`, `worker_id` (`FK -> workers`), `facility_id` (`FK -> essential_facilities`), `custom_label`, `saved_at`, unique `(worker_id, facility_id)`.
4. **`government_schemes`**: `id`, `scheme_code` (unique), `scheme_name`, `government_level` (`CENTRAL`, `STATE`), `state_code`, `state_name`, `department_name`, `category` (`CONSTRUCTION_WELFARE`, `UNORGANISED_WELFARE`, `HOUSING`, `EDUCATION_SCHOLARSHIP`, `HEALTHCARE_INSURANCE`, `PENSION_SOCIAL_SECURITY`, `SKILL_EMPLOYMENT`, `MATERNITY_FAMILY`, `ACCIDENT_DISABILITY`, `FOOD_RATION`), `short_summary`, `benefits_summary`, `financial_assistance_summary`, `eligibility_summary`, `required_documents_json`, `application_steps_json`, `official_website_url`, `official_application_url`, `helpline_number`, `application_mode` (`ONLINE_PORTAL`, `CSC_ESEVAI`, `LABOUR_OFFICE`, `HYBRID`), `scheme_status` (`ACTIVE`, `PAUSED`, `CLOSED`, `UPCOMING`, `NEEDS_VERIFICATION`), `valid_from`, `valid_until`, `source_reference`, `last_verified_at`, `verified_by_user_id` (`FK -> users`), `current_version`, `created_at`, `updated_at`.
5. **`government_scheme_versions`**: `id`, `scheme_id` (`FK -> government_schemes`), `version_number`, `snapshot_json`, `change_summary`, `verified_at`, `verified_by_user_id` (`FK -> users`).
6. **`government_scheme_translations`**: `id`, `scheme_id` (`FK -> government_schemes`), `language_code` (`en`, `ta`, `te`, `hi`, `ml`, `kn`), `localized_name`, `localized_summary`, `localized_benefits`, `localized_eligibility`, `localized_documents_json`, `localized_steps_json`, `translation_status` (`VERIFIED`, `MACHINE_DRAFT`), `updated_at`, unique `(scheme_id, language_code)`.
7. **`worker_support_profiles`**: `id`, `worker_id` (`UNIQUE FK -> workers`), `preferred_language` (`en`/`ta`/`te`/`hi`/`ml`/`kn`), `home_state`, `current_state`, `marital_status`, `dependents_count`, `has_school_going_children`, `housing_situation` (`RENTED`, `SITE_CAMP`, `OWN_HOUSE`, `HOMELESS_NEEDING_HOUSING`, `UNDISCLOSED`), `ration_card_status`, `eshram_registered` (`BOOLEAN`), `tnuwwb_registered` (`BOOLEAN`), `bocw_registered` (`BOOLEAN`), `bank_account_active` (`BOOLEAN`), `aadhaar_seeded` (`BOOLEAN`), `disability_support_needed` (`BOOLEAN`), `annual_income_band`, `profile_consent_granted` (`BOOLEAN`), `consent_version`, `consented_at`, `updated_at`. *(Stores zero raw Aadhaar numbers or biometrics.)*
8. **`worker_scheme_recommendations`**: `id`, `worker_id` (`FK -> workers`), `scheme_id` (`FK -> government_schemes`), `scheme_version`, `eligibility_tier` (`LIKELY_ELIGIBLE`, `POTENTIALLY_ELIGIBLE`, `MISSING_REQUIREMENTS`, `NOT_ELIGIBLE`, `CHECK_OFFICIAL_PORTAL`), `matched_rules_json`, `missing_requirements_json`, `rule_explanation`, `evaluated_at`, unique `(worker_id, scheme_id)`.
9. **`worker_scheme_interactions`**: `id`, `worker_id` (`FK -> workers`), `scheme_id` (`FK -> government_schemes`), `interaction_type` (`VIEWED`, `BOOKMARKED`, `REDIRECTED_OFFICIAL_PORTAL`, `WORKER_REPORTED_APPLIED`), `official_url_visited`, `notes`, `created_at`.
10. **`worker_welfare_assistant_logs`**: `id`, `worker_id` (`FK -> workers`), `language_code`, `query_text`, `detected_intent`, `grounding_mode` (`AI_SERVICE_GROUNDED`, `SPRING_DETERMINISTIC_FALLBACK`), `referenced_facility_ids_json`, `referenced_scheme_ids_json`, `response_text`, `created_at`.
11. **`worksite_welfare_checklists`**: `id`, `checklist_code` (unique), `project_id` (`FK -> projects`), `work_zone_id` (`FK -> work_zones`), `vendor_id` (`FK -> vendors`), `assessed_by_user_id` (`FK -> users`), `drinking_water_status` (`AVAILABLE_VERIFIED`, `DEFICIENT`, `UNAVAILABLE`), `sanitation_status` (`AVAILABLE_VERIFIED`, `DEFICIENT`, `UNAVAILABLE`), `shaded_rest_area_available`, `first_aid_kit_available`, `nearby_govt_hospital_posted`, `csc_welfare_notice_posted`, `overall_compliance_status` (`COMPLIANT`, `ACTION_REQUIRED`, `CRITICAL_DEFICIENCY`), `observations`, `assessed_at`.
12. **`worker_welfare_notifications`**: `id`, `notification_code` (unique), `worker_id` (`FK -> workers`), `category` (`WELFARE_FACILITY`, `GOVT_SCHEME`, `SCHEME_DEADLINE`, `ISSUE_RESOLUTION`, `SITE_WELFARE`), `title`, `message`, `reference_type`, `reference_id`, `deep_link`, `dedupe_key`, `read_at`, `created_at`.

---

## 6. Ten-Phase Implementation Plan

| Phase | Scope & Deliverables | Verification & Git Gate |
|---|---|---|
| **Phase 1** | Repository inspection, existing Maps API audit, DB design, implementation plan & risks (`docs/WORKER_SUPPORT_SYSTEM_AUDIT.md`) | `git commit -m "docs: add worker support architecture audit"` + **STOP for user review** |
| **Phase 2** | Flyway `V25__worker_support_and_welfare.sql`, H2 sequence sync (`application-local-h2.yml`, `application-test-seeded.yml`), JPA entities/repositories, scoped `WorkerSupportAuth` bridge, Worker Support home API (assigned site/zone resolution, zero 6th admin portal) | `mvn test` (`FlywayPostgresMigrationIntegrationTest` + new Phase 2 context/repo tests); `git commit -m "feat(worker-support): add welfare database schema and base entities"` |
| **Phase 3** | Nearby essential facilities backend (`OSM Overpass + Nominatim` proxy, caching, DB fallback, Haversine distance filter, deduplication), saved facilities, issue reporting, `WorksiteWelfareChecklistService`, OSRM routing proxy | `mvn test` (WireMock/MockRestServiceServer external API + fallback tests); `git commit -m "feat(worker-support): implement nearby facilities discovery and safety reporting"` |
| **Phase 4** | Extend existing Leaflet/OSM stack with `WorkerSupportMap.tsx` (using `WorkZoneMap.tsx`/`mapGeometry.ts`), mobile-first Worker Support Home, Nearby Places, Food & Accommodation, Healthcare & Essentials pages, category filters, distance filters (`1/3/5/10 km`), route preview, OSM/`geo:` navigation | `npm run test` & `npm run build` (`vitest`); `git commit -m "feat(worker-support): integrate Leaflet/OSM nearby facility map and navigation"` |
| **Phase 5** | Verify official portals (`tnuwwb.tn.gov.in`, `labour.tn.gov.in`, `tnesevai.tn.gov.in`, `eshram.gov.in`, `labour.gov.in`, `pmaymis.gov.in`, `scholarships.gov.in`, `india.gov.in`); build Scheme Catalogue service, versioning, `ACTIVE/PAUSED/CLOSED/UPCOMING/NEEDS_VERIFICATION` lifecycle, HTTPS link validation & frontend catalogue | Official link check + backend/frontend tests; `git commit -m "feat(worker-support): build government welfare scheme catalogue"` |
| **Phase 6** | Deterministic explainable Eligibility Recommendation Engine (no fake `%` AI scores), opt-in `worker_support_profiles` wizard (consent + non-PII attributes), recommendation cards, official portal redirect tracking | Backend rule unit tests + frontend interactive wizard tests; `git commit -m "feat(worker-support): implement explainable welfare eligibility and recommendation engine"` |
| **Phase 7** | Grounded AI Welfare Assistant endpoint on `ai-service:8000` (`/api/v1/worker-support/assistant/query`), Spring Boot deterministic fallback + assistant logs, `worker-support` chat drawer | `pytest` in `ai-service` + Spring integration tests + UI tests; `git commit -m "feat(worker-support): add grounded AI welfare and scheme assistant"` |
| **Phase 8** | Multilingual scheme & worker UI localization (`en`, `ta`, `te`, `hi`, `ml`, `kn`), Web Speech API TTS Read-Aloud, gated voice input (`Permissions-Policy`), large-button mobile-first polish, worksite welfare checklist UI across existing 5 portals & `worker_welfare_notifications` | Frontend unit/i18n tests + CSS mobile layout checks; `git commit -m "feat(worker-support): implement multilingual worker UX and portal integration"` |
| **Phase 9** | Backend REST security tests (IDOR, role isolation between workers and operator portals), offline/rate-limited fallback resilience tests, performance checks | Full `mvn test`, `pytest`, `vitest`, `tsc && vite build`; `git commit -m "test(worker-support): add comprehensive security, persistence and workflow tests"` |
| **Phase 10** | Full-stack live startup (PostgreSQL/H2, Spring Boot, AI Service, Vite), real Chrome browser E2E walkthrough across Worker Support + existing 5 portals, regression verification (`WorkerTrust`, `SmartBid`, `WorkZonesMap`, `Public Vision`), docs & runbooks (`docs/WORKER_SUPPORT_USER_GUIDE.md`, `docs/WORKER_SUPPORT_VERIFICATION_REPORT.md`) | Clean CI build + browser screenshots/E2E verification; `git commit -m "chore(worker-support): finalize integration, verification and documentation"` |

---

## 7. Identified Risks, Limitations & Mitigations

| Risk / Limitation | Root Cause | Planned Mitigation |
|---|---|---|
| **Public OSM Overpass / OSRM Rate Limits & Network Blocks** | Public Overpass (`overpass-api.de`) and OSRM (`router.project-osrm.org`) enforce concurrency/QPS limits and may fail in restricted CI sandboxes. | Backend proxy caches responses in PostgreSQL `essential_facilities`, rate-limits outbound requests, uses short timeouts, and falls back deterministically to DB records / Haversine distance (`duration_seconds = null`, explicit notice). Never fabricate POIs or routes. |
| **Official Scheme URLs & Terms Drift** | Government portals (`tnuwwb.tn.gov.in`, `tnesevai.tn.gov.in`, etc.) periodically reorganize URLs or revise financial allowances. | Store verified snapshots in `government_scheme_versions` with `last_verified_at` and `scheme_status = NEEDS_VERIFICATION` workflow for `PLATFORM_ADMIN` review; validate HTTPS links; never guess scheme rules without primary verification. |
| **Worker vs Operator Account Model** | Existing `workers` rows are not `users` accounts, preventing direct `/api/auth/login` sign-in by construction workers. | Implement scoped `WORKER_SUPPORT` self-service verification tied to active WorkerTrust records without adding a 6th operational portal or granting access to enterprise APIs. |
| **Worker-Zone Coordinates Missing on Legacy Zones** | Some zones may rely on PIN code/locality without `center_latitude`/`center_longitude`, or workers may decline browser GPS. | Fall back cleanly to manual city/PIN selection via Nominatim/zone directory; government schemes and assistant remain 100% accessible without location permission. |
| **Microphone Locked in Nginx (`microphone=()`)** | `frontend/nginx.conf` disables microphone API globally. | Gate microphone voice input behind capability detection, clear fallback text input, and explicit permission config (`microphone=(self)` if voice input is enabled in production). |
| **Unsafe Machine Translation of Legal Eligibility Criteria** | `DomTranslationObserver.tsx` swaps visible DOM strings generically. | Exclude critical eligibility notices where needed or back every supported language (`en`, `ta`, `te`, `hi`, `ml`, `kn`) with curated `government_scheme_translations` rows and audited dictionaries, visibly labeling any untranslated fields. |
| **H2 CI Sequence Parity** | Flyway is disabled in `application-test-seeded.yml` (`ddl-auto: create-drop`), requiring manual sequence registration in JDBC URL `INIT`. | Every sequence added to `V25` will simultaneously be added to `application-local-h2.yml` and `application-test-seeded.yml`, verified via both `mvn test` and `FlywayPostgresMigrationIntegrationTest`. |
