# Phase 8 — Geospatial Map Optimization, 15-Step Five-Portal Lifecycle & Restart Persistence Handover

**Branch:** `feature/infrapulse-production-readiness`  
**Phase Status:** Completed & Verified  

---

## 1. Infrastructure Map Optimization (Module 9)

### 1.1 Spatial Utilities (`frontend/src/utils/mapGeometry.ts`)

Implemented pure TypeScript, zero-external-dependency geospatial helpers in [`mapGeometry.ts`](../frontend/src/utils/mapGeometry.ts):

- **Viewport Culling (`filterZonesInViewport`)**: Clips rendered map overlays to visible viewport bounds with padding (`paddingFactor = 0.25`) when dense work-zone lists (`> 15`) are loaded.
- **Zoom-Adaptive Corridor Clustering (`clusterZonesForZoom`)**: Dynamically groups nearby markers at overview zooms (`zoom <= 12`, minimum cluster size `3`) using zoom-scaled degree buckets while preserving the active `selectedZoneId` marker unclustered and tagging each cluster with its highest-severity status (`BLOCKED` > `DELAYED` > `ACTIVE` > `AVAILABLE` > `COMPLETED`). Clicking a cluster fits the viewport to the cluster bounds.
- **GeoJSON Boundary Simplification (`simplifyGeoJsonGeometry` & `simplifyRingRdp`)**: Applies Ramer–Douglas–Peucker vertex reduction on `Polygon` / `MultiPolygon` / `Feature` GeoJSON rings at lower zooms (`zoom < 15`) while preserving closed ring topology and full vertices at close inspection zooms (`zoom >= 15`).

### 1.2 Interactive Map Component (`frontend/src/components/maps/WorkZoneMap.tsx`)

Upgraded [`WorkZoneMap.tsx`](../frontend/src/components/maps/WorkZoneMap.tsx) while maintaining full backward compatibility across `WorkZonesPage`, `CommandCenterPage`, `PublicLandingPage`, and `PublicProjectDetailPage`:

- Added `zoomend` and `moveend` viewport synchronization without triggering bounds jumps on zoom/pan.
- Added interactive layer visibility controls (`Markers`, `Cluster`, `Zones`, `Geofence`) in the overlay bar alongside existing `Fit All Zones` and offline/fallback tile mirror indicators.
- Added Vitest tests in [`workZoneMap.test.ts`](../frontend/src/tests/workZoneMap.test.ts) covering corridor clustering, viewport culling, and RDP polygon simplification (`11` tests in `workZoneMap.test.ts`).

---

## 2. Full 15-Step Five-Portal Lifecycle & Cold Restart Persistence E2E (Module 19 & 14.4)

Created [`MasterLifecycleRestartPersistenceIntegrationTest.java`](../backend/src/test/java/com/infrapulse/modules/e2e/MasterLifecycleRestartPersistenceIntegrationTest.java) executing the complete end-to-end lifecycle against a persistent file-backed H2 PostgreSQL-mode database (`jdbc:h2:file:...`) and persistent disk upload directories (`evidence`, `workertrust`, `smartbid`, `contracts`):

1. **Steps 1–5 (Admin, Vendor x2, PM, Finance, Field QA)**: Admin creates Project + `TRENCHING -> ROAD_RESURFACING` DAG rule -> Admin publishes SmartBid Tender -> Two contractors submit competitive bids (`Vendor A` isolated from `Vendor B` bid with `403`) -> PM technical evaluation, Finance opening & evaluation, Field QA resource check -> Admin approves Contract Award linking project (`TenderAward`, `BidExecutionBaseline`, `VendorAgreement`, `ProjectMilestone`).
2. **Steps 6–8 (WorkerTrust, Site Entry, DAG Gate)**: Vendor registers worker (`MANUAL_REVIEW`, explicit consent) -> PM approves worker -> `EXCAVATION_SAFETY` certification added and verified -> Worker assigned to zone + QR badge validated -> Field Engineer records site entry (`allowed: true`) -> PM verifies DAG dependency blocks `ROAD_RESURFACING` (`400`) before allocating `TRENCHING`.
3. **Steps 9–11 (Evidence, AI Assessment, Human Review)**: Vendor accepts, starts, and uploads **3 visually distinct JPEGs** (`BEFORE_WORK`, `WORK_IN_PROGRESS`, `AFTER_WORK` -> `100%` completeness) -> triggers AI Quality Assessment -> Field QA creates Human Inspection Review, records calibrated physical depth (`1.30m`), and approves decision (`201 Created`, transitioning assignment to `COMPLETED` / `RELEASED`).
4. **Steps 12–14 (Finance, Public Vision, Analytics & Audit)**: Milestone associated with completed assignment -> eligibility evaluated (`eligible: true`) -> Vendor submits invoice -> Finance verifies, approves, and authorizes simulated payment (`AUTHORIZED`) -> Admin initializes & publishes Public Vision demonstration (`publicId` readable anonymously via `/api/public/v1/projects/{publicId}`) -> Admin queries Command Center, Analytics & global SHA-256 audit chain (`VALID`, `0` invalid events).
5. **Step 15 (Cold Application Shutdown & Second Context Restart)**: `@DirtiesContext` tears down Context #1 cleanly; a brand-new Spring `ApplicationContext` (`contextTwoHash != contextOneIdentityHash`) boots against the same persisted disk DB and upload folders and verifies Project, Tender (`AWARDED`), Baseline, Assignment (`COMPLETED`/`RELEASED`), Assessment (`PASS`), Review (`COMPLETED`), PaymentAuthorization (`AUTHORIZED`), Public Vision disclosure, **exact SHA-256 byte-for-byte parity of downloaded evidence image `/api/v1/evidence/{id}/file`**, persisted cross-portal notifications, and valid `50`-event SHA-256 audit chain (`invalid=0, violations=0`).

### Production Hibernate Bug Fixed During Stage 8 E2E Testing

In [`QualityInspectionService.java`](../backend/src/main/java/com/infrapulse/modules/quality/service/QualityInspectionService.java), `assessAssignmentQuality()` previously persisted findings via `findingRepository.saveAll(findings)` and then overwrote `assessment.setFindings(findings)` with the un-merged list, causing Hibernate `NonUniqueObjectException` / silent `UnexpectedRollbackException` when `HumanReviewService.ensureReviewForAssessment()` auto-enqueued reviews inside the same session. Updating `assessAssignmentQuality()` to attach findings directly to the managed `assessment.getFindings()` collection and persist once via `assessmentRepository.save(assessment)` resolved the crash cleanly.

---

## 3. Automated Backup & Restore Integrity Drill (Module 16)

Added executable offline disaster-recovery verification script [`scripts/verify-backup-restore-drill.sh`](../scripts/verify-backup-restore-drill.sh):

- Seeds multi-module upload stores (`evidence`, `workertrust`, `smartbid`, `contracts`).
- Runs `scripts/backup-uploads.sh` -> verifies `.tar.gz.sha256` sidecar -> extracts archive into a clean directory -> verifies exact `4/4` file-tree and SHA-256 byte parity.
- Exercises `scripts/restore-postgres.sh` fail-closed guards confirming it aborts (`rc=1`) both when `.sha256` is missing and when a `.sha256` sidecar is tampered with.

---

## 4. Stage 8 Verification Summary

- **Spring Boot Backend (`mvn -f backend/pom.xml test -B`)**: **`248` tests run, `0` failures, `0` errors, `1` skipped** (`FlywayPostgresMigrationIntegrationTest` conditionally skipped when no local Docker daemon is running).
- **Release Readiness & DR (`bash scripts/verify-release-readiness.sh --skip-maven && bash scripts/verify-backup-restore-drill.sh`)**:
  - Frontend Vitest: **`29` test files / `236` tests passed**
  - TypeScript (`tsc --noEmit`): `0` errors; Production build (`vite build`): `2,747` modules
  - AI Service & WorkerKYC Pytest: **`42 passed`** (`0` failures)
  - Backup & Restore Integrity Drill: **`4/4` checks passed**
