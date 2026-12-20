# InfraPulse SmartBid — Resource Reality Checker

> **Primary Implementation:** `SmartBidResourceRealityService.java`  
> **UI Module:** `ResourceRealityCheckerPanel.tsx` (`/smartbid/resources`)

---

## 1. Objective

Prevent "paper bidding" — where a contractor proposes skilled crews and heavy machinery on paper that either do not exist, lack valid WorkerTrust clearance, or are already double-booked onto active municipal sites or competing concurrent tenders.

---

## 2. Privacy-Preserving WorkerTrust Verification

SmartBid connects directly to `WorkerVendorAssociationRepository` and `WorkerProjectAssignmentRepository` while upholding strict privacy boundaries:

1. Counts only active, non-archived workers associated with the bidding vendor whose status is `APPROVED`, `ASSIGNED`, or `ACTIVE_ON_SITE`.
2. Evaluates overlapping active `WorkerProjectAssignment` date windows (`windowStart`..`windowEnd`) against competing project schedules.
3. Computes `availableVerifiedWorkersCount = approvedWorkersCount - assignedWorkersOverlapCount`.
4. **Zero PII / Biometric Leakage:** API DTOs (`ResourceRealityReportDto`, `ContractorReputationDto`) expose **only aggregate counts and adequacy ratios**. Worker names, phone numbers, Aadhaar/PAN references, GPS coordinates, and Video KYC images/embeddings are never returned by SmartBid endpoints.

---

## 3. Verified Equipment & Double-Booking Detection

Vendors register physical machinery assets in `vendor_equipment_assets` (`OWNED` or `LEASED`, serial/registration ref, verification status, current project link). During bid analysis:

- **Ownership Verification Flag:** Unverified leased/owned assets referenced in a bid are highlighted so evaluators know documentation is pending.
- **Active Project Overlap:** If a linked `VendorEquipmentAsset` has `availabilityStatus == COMMITTED` on an active InfraPulse project (`currentProjectId != tender.projectId`) with overlapping dates, SmartBid generates a persistent `BidResourceConflict` (`HIGH` severity).
- **Cross-Tender Bid Overlap:** Checks `ACTIVE_COMPETING_BID_STATUSES` (`SUBMITTED`, `UNDER_TECHNICAL_EVALUATION`, `TECHNICALLY_QUALIFIED`, `FINANCIAL_EVALUATION`, `SHORTLISTED`, `AWARDED`) to detect if the same serialized equipment unit is simultaneously committed to another open bid for the same timeline window.

---

## 4. Contractor Digital Reputation (`SmartBidReputationService`)

Reputation cards (`ContractorReputationPanel.tsx`) summarize strictly verifiable operational telemetry:
- Associated InfraPulse project count and work assignment completion count/rate (`%`)
- Completed vs passed `QualityAssessment` percentage and open `CorrectiveAction` count
- Recorded `WorkerIncident` count (neutral historical telemetry — never automated blacklisting)
- Current approved `WorkerTrust` headcount & verified equipment units
- **Fair Newcomer Rule:** Vendors without prior InfraPulse execution history receive a neutral `NEW_CONTRACTOR_NO_PRIOR_HISTORY` / `NO_PRIOR_HISTORY` indicator and are never assigned a failing score due to missing historical data.
