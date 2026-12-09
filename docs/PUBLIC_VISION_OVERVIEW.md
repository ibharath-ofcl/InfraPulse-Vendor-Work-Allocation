# InfraPulse Public Vision — Product Overview & Phased Roadmap

> **Tagline:** *See the Progress. Explore the Future.*  
> **Primary Branch:** `feature/infrapulse-public-vision`  
> **Access Model:** Public-facing transparency mode integrated into InfraPulse AI (retains the existing five internal roles: Admin, Project Manager, Vendor, Field Engineer / Quality Inspector, Finance Officer — **not** a sixth employee role).

---

## 1. Executive Vision

**InfraPulse Public Vision** extends the operational InfraPulse AI platform into a civic-grade public infrastructure transparency experience. Citizens and stakeholders can discover published infrastructure projects, inspect verified construction milestones, distinguish real site photography from illustrative renders/visualizations, track historical project updates, and explore approved geospatial corridors without accessing confidential contracts, worker identities, or internal governance logs.

Core UX principles:
- **Truthful Data Provenance:** Public statistics are computed strictly from published database records. Every visual clearly discloses whether it is an actual site photograph, approved engineering render, illustrative diagram, or AI-generated visualization (*"AI-generated illustrative visualization — not actual construction evidence."*).
- **Strict Public/Internal Boundary:** Sequential internal database IDs, vendor financial accounts, confidential agreements, worker identity documents, incident records, and internal audit notes are never serialized into `/api/public/v1/**` responses.
- **Zero Disruption to Internal Roles:** Existing `Official Portal` authentication, RBAC authorities, WorkerTrust, Dependency Engine, Quality Inspection, Finance milestones, and Intelligence Suite remain intact.

---

## 2. Observed Baseline Architecture

Inspection of the repository confirms the following production foundations that Public Vision builds upon:

| Layer | Existing Implementation | Reuse Strategy for Public Vision |
|---|---|---|
| **Backend Core** | Java 21, Spring Boot 3, Spring Security (stateless JWT), Spring Data JPA, Flyway (`V1`–`V17`), PostgreSQL + H2 (`MODE=PostgreSQL` local/test), `AuditService` | Add `V18__public_vision_portal.sql`, new `modules/publicvision/` package, public read-only endpoints under `/api/public/v1/**`, internal curation endpoints under `/api/v1/public-publications/**`, hash-chained audit logging via `AuditService` |
| **Domain Entities Reused** | `Project` (`ProjectRepository`), `WorkZone` (`WorkZoneRepository`), `ProjectMilestone` (`ProjectMilestoneRepository`), `WorkAssignment` (`WorkAssignmentRepository`), `WorkEvidence` (`WorkEvidenceRepository` + `EvidenceStorageService`), `HumanInspectionReview` (`HumanInspectionReviewRepository`), `ProjectManagerAssignment` (`ProjectManagerAssignmentRepository`) | Reference existing `projects.id`, `project_milestones.id`, `work_evidence.id`, and `users.id` via foreign keys; map internal statuses (`PLANNED`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `CANCELLED`) cleanly to public-safe statuses |
| **Frontend Shell & Design** | React 18, TypeScript, Vite, Tailwind CSS (`src/styles/index.css`), Apple Liquid Glass tokens (`.liquid-glass-panel`, `.liquid-glass-workspace`), `ThemeProvider` (Light/Dark/Auto), Leaflet (`WorkZoneMap.tsx`), Axios (`src/services/api.ts`) | Dual-path `LoginPage.tsx` (`Official Portal` + `Explore Public Projects`), unauthenticated `publicApiClient` in `api.ts`, public routes under `/public/*` via `PublicVisionLayout`, guest-safe `AuthProvider.tsx` guard, plus internal publication controls inside `ProjectDetailPage.tsx` |
| **AI & Visual Foundation** | FastAPI `ai-service` (OpenCV, Pillow, computer vision checks) + backend `NanoStudioService` (`GEMINI_API_KEY`, `gemini-2.5-flash-image` / `gemini-3-pro-image-preview`) | Preserved as-is in Module 1; expanded in Module 2 for human-reviewed Nano Banana AI Visualization Studio |

---

## 3. Six-Module Sequential Implementation Plan

| Module | Scope & Deliverables | Status |
|---|---|---|
| **Module 1** | **Public Entry Point & Project Discovery Portal** — Dual-entry LoginPage, Public Landing (`/public`), Searchable/Filterable Project Directory (`/public/projects`), Public Project Details (`/public/projects/:publicId`), Public Read-Only REST API (`/api/public/v1/**`), IP Rate Limiting, Internal Admin/PM Publication & Curation Workflow | **Current Scope** |
| **Module 2** | **Nano Banana AI Visualization Studio** — Authorized Gemini/Nano Banana backend studio (`GOOGLE_GEMINI_API_KEY`, `GOOGLE_IMAGE_MODEL`), project-context prompts, reference image anchoring, mandatory provenance labeling, human review gate before public publishing | Planned (Pending Module 1 Approval) |
| **Module 3** | **Interactive 3D Infrastructure Explorer** — `/public/projects/:publicId/3d`, Three.js / R3F / Drei, GLB/glTF & IFC onboarding/approval, exterior/interior camera modes, component metadata panel, cutaway mode, truthful model classification | Planned |
| **Module 4** | **Public Progress Transparency & Project Story Mode** — Separated physical vs. milestone vs. inspection vs. public financial transparency, Story Mode chapters, multilingual framework (`en`, `te`, `ta`, `hi`), explicit verification timestamps | Planned |
| **Module 5** | **Citizen Connect, Issue Reporting & Project QR** — `"Your City. Your Voice."` issue submission (`INF-CIT-...` tracking IDs), abuse validation/rate limiting, privacy protection, internal PM/FE/Vendor triage, site QR portal links | Planned |
| **Module 6** | **Smart City Map, Experience Polish & Release** — Unified multi-layer city discovery map, SEO/accessibility/performance pass, end-to-end regression suite, release checklist | Planned |
