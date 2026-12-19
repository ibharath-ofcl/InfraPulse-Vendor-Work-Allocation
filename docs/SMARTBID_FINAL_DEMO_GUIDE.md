# InfraPulse SmartBid — Live Demonstration Walkthrough Guide

> **Tagline:** *The Right Contractor. The Right Cost. The Right Infrastructure.*  
> **Quick Access:** Sidebar → **SmartBid Procurement** (`/smartbid`)

---

## 1. Explicitly Labelled Demonstration Credentials

| Role | Email | Password | Primary Demo Focus |
| :--- | :--- | :--- | :--- |
| **Platform Admin** | `admin@infrapulse.gov.in` | `Admin@InfraPulse2025!` | Global SmartBid overview, Publishing tenders, Final Award authorization, SHA-256 Audit verification |
| **Project Manager** | `pm@infrapulse.gov.in` | `Password123!` | Tender Wizard, Technical evaluation, COI declaration, Investigating execution shortages |
| **Contractor (Live Bidder)** | `vendor@infrapulse.gov.in` | `Password123!` | Marketplace eligibility, Submitting a fresh two-envelope bid & downloading receipt PDF |
| **BuildCore [DEMO]** | `buildcore.demo@infrapulse.gov.in` | `Password123!` | Inspecting why low-cost compressed bid received Resource Conflict & Anomaly flags |
| **Finance Officer** | `finance@infrapulse.gov.in` | `Password123!` | Unsealing **Envelope 2 (Financial Opening)** & recording financial evaluation |
| **Field Engineer** | `field@infrapulse.gov.in` | `Password123!` | Verifying financial confidentiality & logging post-award `Bid-to-Execution` shortages |

---

## 2. Pre-Seeded Live Scenarios (`SmartBidDemoSeedRunner`)

1. **`Smart Road Infrastructure Development — Zone A [DEMO]` (`ROAD_RESURFACING`, Bengaluru Zone A `560001`, QCBS Policy):**
   - Initially **Financial Envelopes Sealed** so reviewers can demonstrate pre-opening technical & resource evaluation without seeing price totals.
   - Includes **BuildCore Engineering [DEMO]** (low quoted cost, compressed 55-day timeline, 12/20 WorkerTrust workers, `EQ-DEMO-BLD-EX01` conflicting with active project `PRJ-BLR-202`, missing labour/equipment cost split) vs **UrbanWorks Contractors [DEMO]** (full 20+ WorkerTrust headcount, 3 verified excavators, full MoRTH 507 safety/QA plans).
2. **`South Sector Stormwater Culvert [DEMO]` (`AWD-...` Awarded Execution Baseline):**
   - Awarded to **Apex Infrastructure Solutions [DEMO]**, automatically linked to an active InfraPulse Project & `VendorAgreement`.
   - Demonstrates live **Bid-to-Execution Promise Verification** with a pre-logged `WORKER_SHORTAGE` deviation (`20 approved workers` promised vs `14 workers deployed on site`).

---

## 3. Recommended 5-Minute Live Jury Flow

1. **Overview & Scale (Admin):** Open **SmartBid Procurement** (`/smartbid`). Show real DB metrics, QCBS charts, and explicitly labelled `[DEMO]` safety/reset controls.
2. **Pre-Opening Two-Envelope Secrecy (PM / Admin):** Open **AI Bid Intelligence** (`/smartbid/intelligence`) on **Zone A [DEMO]**. Show quoted prices marked `Sealed`, click **"Why this score?"** on BuildCore vs UrbanWorks to reveal transparent criterion weights, and open **Resource Reality** (`/smartbid/resources`) to point out the `EQ-DEMO-BLD-EX01` double-booking conflict caught across InfraPulse projects.
3. **Live Financial Opening & Award (Finance -> Admin):** Sign in as `finance@infrapulse.gov.in`, open **Committee & Award**, submit COI declaration, click **Open Financial Envelopes**, then evaluate BOQ totals. Switch to `admin@infrapulse.gov.in` to finalize Award + download the official `%PDF-1.4` **Award Summary PDF**.
4. **Field Accountability (Field Engineer -> PM):** Sign in as `field@infrapulse.gov.in` → confirm confidential financial tabs stay hidden, open **Bid-to-Execution** (`/smartbid/tracker`), and show how promised vs actual workforce & equipment gaps surface immediately on awarded projects.
5. **Cryptographic Integrity (Audit):** Open **Audit Ledger** (`/smartbid/audit`), click **Verify Chain**, and show zero-tampering SHA-256 chain validation across every procurement step.
