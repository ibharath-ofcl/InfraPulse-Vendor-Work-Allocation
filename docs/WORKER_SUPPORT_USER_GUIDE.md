# InfraPulse AI — Worker Support & Welfare User & Operator Guide

**Module:** InfraPulse Worker Support  
**Tagline:** *Essential Services. Government Benefits. Better Lives.*  
**Branch / Baseline:** `feature/worker-support-welfare` (`V25__worker_support_and_welfare.sql`)

---

## 1. Architecture & Access Model (Five Operational Portals + Worker Self-Service)

InfraPulse maintains **five operational enterprise portals** (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`) in the main dashboard (`AppSidebar`). Worker Support is exposed through:

1. **Worker Self-Service Experience (`/worker-support/login` & `/worker-support/*`)** — A lightweight, mobile-first workspace accessible from the **Worker Support** link (`data-testid="open-worker-support-link"`) on `/login`.
2. **Integrated Worksite Welfare Management (`/workertrust` → `Worksite Welfare`)** — Embedded directly inside the existing **WorkerTrust Safety** portal tab across all five operational roles without adding a sixth administrative portal.

### How Eligible Workers Sign In
Workers with active **APPROVED**, **ASSIGNED**, or **ACTIVE_ON_SITE** WorkerTrust status (and no active suspension or archival) can sign in at `/worker-support/login` using either:
- **Worker Code & Mobile Number** (`POST /api/v1/worker-support/auth/session`, e.g., `INF-WRK-2026-000001` and registered 10-digit/formatted mobile `9845122334`), or
- **WorkerTrust QR Credential** (`POST /api/v1/worker-support/auth/qr-session`, scanning/pasting their active `INFRAPULSE:WRK:...` badge token).

> [!IMPORTANT]
> Scoped `WORKER_SUPPORT` tokens are cryptographically isolated from internal enterprise operator APIs (`/api/v1/projects`, `/api/v1/smartbid`, `/api/v1/finance`, `/api/users`, `/api/v1/notifications`, `/api/auth/me`) and are invalidated immediately if a worker is suspended or archived.

---

## 2. Navigating the Worker Self-Service Experience (`/worker-support/*`)

| Route | View | Key Capabilities |
|---|---|---|
| `/worker-support` | **Home** | Worker summary, **Read-Aloud (`Listen` / `Stop`)** button, 6-language pill switcher, emergency strip (**108 / 112 / 14434**), active site selector, welfare notification feed |
| `/worker-support/nearby` | **Nearby Places** | Interactive Leaflet + OpenStreetMap (`WorkerSupportMap`) & list split view across all 7 categories |
| `/worker-support/food-stay` | **Food & Accommodation** | Curated & OSM food canteens/messes (Veg/Non-Veg filters, max price) and hostels/dormitories/lodges |
| `/worker-support/healthcare` | **Health, Water & Civic** | Government & private hospitals, clinics, safe drinking water points, public toilets/rest areas, CSC/e-Sevai offices, and schools |
| `/worker-support/saved` | **Saved Places** | Bookmarked essential facilities with quick remove & map navigation |
| `/worker-support/schemes` | **Government Schemes** | 17+ verified Central & State schemes across 10 welfare categories (accessible **without** GPS permission) |
| `/worker-support/recommendations` | **My Benefits** | DPDP opt-in household indicator wizard + deterministic, rule-explained eligibility tiers |
| `/worker-support/assistant` | **Welfare Assistant** | Multilingual grounded Q&A assistant + clickable quick actions + permission-gated **Voice Input** + **Listen** TTS |
| `/worker-support/help` | **Help & Support** | 108/112 click-to-call cards, privacy guarantees, and status tracker for worker-submitted facility reports |

### Location Origin Controls (GPS Is Always Optional)
Workers can switch origin cleanly via `LocationSelectorBar`:
1. **Assigned Construction Site** (default; loaded from active `worker_project_assignments` + `work_zones` — device GPS is never assumed to be the job site).
2. **Use Current Location** (explicit browser geolocation permission).
3. **Search Another Location** (matches local `work_zones` plus OpenStreetMap Nominatim in India).

### Directions, Distance & Reporting Unsafe Facilities
- **Distance Filters:** `1 km`, `3 km`, `5 km`, `10 km`, and custom radius (capped at `50 km`).
- **Route & External Map Handoff:** Clicking **Directions** queries OSRM (`WALKING` / `DRIVING`) and renders the route polyline, distance (`km`/`m`), travel duration, **Open in OpenStreetMap** link, and mobile `geo:` URI. If OSRM is unreachable, the UI clearly shows **`HAVERSINE_STRAIGHT_LINE_FALLBACK`** with straight-line distance and `durationSeconds = null` (never fabricating travel time).
- **Accommodation & Pricing Honesty:** Unconfirmed accommodations never claim live room vacancy (`availabilityConfirmedByProvider = false` displays a notice to phone/check directly).
- **Reporting Broken/Unsafe Facilities:** Selecting **Report Issue** submits a persistent `facility_issue_reports` ticket. Reporting `UNSAFE_WATER`, `EMERGENCY_HAZARD`, or `CRITICAL` severity automatically marks the facility `FLAGGED_UNSAFE` and alerts `PLATFORM_ADMIN`, `PROJECT_MANAGER`, and `FIELD_ENGINEER`.

---

## 3. Multilingual Support, Read-Aloud & Voice Input

- **6 Primary Languages:** Switch seamlessly in the top header (`English (EN)`, `தமிழ் (TA)`, `తెలుగు (TE)`, `हिन्दी (HI)`, `മലയാളം (ML)`, `ಕನ್ನಡ (KN)`), synchronized with `useI18n()`.
- **Verified Scheme Copy Protection:** Official legal eligibility rules and deterministic evaluation explanations are protected with `data-i18n-skip="true"` and backed by curated `government_scheme_translations` records, showing a clear fallback badge whenever an entry displays English source terms.
- **Audio Accessibility:** `ReadAloudButton` uses browser Web Speech synthesis (`en-IN`, `ta-IN`, `te-IN`, `hi-IN`, `ml-IN`, `kn-IN`) with immediate `Stop` cancellation.
- **Voice Search (`WelfareAssistantChatWidget`):** Requires explicit browser capability and `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)`; gracefully instructs the worker to type if unsupported or denied.

---

## 4. Government Schemes & Opt-In DPDP Eligibility Recommendations

- **Scheme Catalogue (`/worker-support/schemes`):**
  - Covers Central & State programs including **e-Shram**, **AB PM-JAY**, **PMAY-Urban**, **ONORC Ration Portability**, **PM-SYM Pension**, **PMSBY / PMJJBY**, **BOCW / TNCWWB**, **TN Makkalai Thedi Maruthuvam**, **CMCHIS**, and state boards (`KA`, `MH`, `TN`, etc.).
  - Every official link is validated to start with `https://` (`OfficialSchemeUrlValidator`). Clicking **Official Portal** records an auditable `REDIRECTED_OFFICIAL_PORTAL` event (blocking untrusted hosts/protocols).
- **DPDP Consent & Non-PII Profiling (`/worker-support/recommendations`):**
  - Requires explicit consent (`profileConsentGranted = true`, policy `WELFARE-PROFILE-DPDP-V1`) before saving optional household indicators (`homeState`, `housingSituation`, `rationCardStatus`, `eshramRegistered`, `tnuwwbRegistered`, `bocwRegistered`, `bankAccountActive`, `aadhaarSeeded`, `annualIncomeBand`, `dependentsCount`, `hasSchoolGoingChildren`, `disabilitySupportNeeded`).
  - Inputs matching 12-digit Aadhaar patterns are rejected (`HTTP 400`).
  - Clicking **Withdraw Consent & Clear Profile** erases optional profile indicators and clears stored `worker_scheme_recommendations`.
  - **Deterministic Tiers:** Schemes are classified strictly by published rules into `LIKELY_ELIGIBLE`, `POTENTIALLY_ELIGIBLE`, `MISSING_REQUIREMENTS`, `CHECK_OFFICIAL_PORTAL`, or `NOT_ELIGIBLE`—never fabricated percentages.

---

## 5. Operator Workflows Inside `/workertrust` → `Worksite Welfare`

| Role | Permitted Worker Support Actions |
|---|---|
| **Platform Admin** | Create/update/transition `government_schemes` lifecycle (`ACTIVE`/`PAUSED`/`CLOSED`/`UPCOMING`/`NEEDS_VERIFICATION`), create/verify `essential_facilities`, resolve `facility_issue_reports`, submit/review `worksite_welfare_checklists`, view accessible workers |
| **Project Manager** | Manage curated local facilities, verify facilities, resolve facility issue reports on managed projects, submit/review `worksite_welfare_checklists` |
| **Field QA Engineer** | Register/verify local facilities, resolve facility issue reports, submit/review `worksite_welfare_checklists` (`UNAVAILABLE` water/sanitation flags `CRITICAL_DEFICIENCY`) |
| **Vendor Contractor** | Register verified local vendor-site facilities, submit/review `worksite_welfare_checklists` for associated projects, inspect scoped company workers (`listEligibleWorkersForOperator`) |
| **Finance Officer** | Read-only compliance visibility into `worksite_welfare_checklists` and `facility_issue_reports` for budget & welfare oversight (blocked from mutating facilities, schemes, or checklists) |
