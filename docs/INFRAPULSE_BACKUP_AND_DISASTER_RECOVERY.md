# InfraPulse AI — Backup, Restore & Disaster Recovery Runbook

## 1. Scope & Covered Persistence Assets

InfraPulse AI stores mission-critical state across two stateful tiers:

1. **PostgreSQL Relational Database (`infrapulse_db`)**:
   - Managed deterministically through Flyway schema migrations `V1__init.sql` through `V24__platform_notifications.sql`.
   - Houses users/RBAC, projects, vendors, work zones, DAG dependency rules, work assignments, SmartBid tenders/bids/awards/baselines, WorkerTrust records & KYC sessions, quality assessments & human review decisions, simulated payment authorizations & append-only SHA-256 audit ledger (`audit_events`), Public Vision disclosures, Citizen Connect complaints, file metadata (`stored_file_objects`), async AI jobs (`ai_async_jobs`), and persistent cross-portal notifications (`platform_notifications`).
2. **Uploaded Media & Document Store (`uploads/`)**:
   - Evidence photographs, tender documents, contract PDFs, WorkerTrust documents, and AI Studio outputs referenced by object key/path from PostgreSQL (`stored_file_objects`, `work_evidence`, `tender_documents`, `worker_documents`).

> [!IMPORTANT]
> Relational backups (`backup-postgres.sh`) and uploaded object backups (`backup-uploads.sh`) must be captured on the same backup schedule so database references remain synchronized with files on disk/object storage.

---

## 2. Backup Procedures

### 2.1 PostgreSQL Logical Custom-Format Dump

Script: [`scripts/backup-postgres.sh`](../scripts/backup-postgres.sh)

- Uses `pg_dump -Fc` (PostgreSQL compressed custom archive format) against either `DB_HOST` / `PGHOST` or an auto-detected running container (`infrapulse-prod-postgres`, `infrapulse-postgres`, or override `DB_CONTAINER`).
- Verifies non-empty dump creation and aborts with cleanup on zero-byte files.
- Generates two companion verification files alongside every dump:
  - `<dump>.sha256` — SHA-256 digest (`shasum -a 256` / `sha256sum` / Python `hashlib` fallback)
  - `<dump>.meta.json` — UTC timestamp, database name, byte size, and SHA-256 hash
- Automatically prunes expired `.dump`, `.dump.sha256`, and `.dump.meta.json` artifacts older than `RETENTION_DAYS` (default `30` days).

```bash
# Containerized PostgreSQL backup
./scripts/backup-postgres.sh ./backups/postgres

# Managed / External PostgreSQL host backup
DB_HOST=pg.internal.example DB_PORT=5432 DB_NAME=infrapulse_db DB_USER=postgres DB_PASSWORD=... \
  ./scripts/backup-postgres.sh /var/backups/infrapulse/postgres
```

### 2.2 Uploaded Files & Evidence Backup

Script: [`scripts/backup-uploads.sh`](../scripts/backup-uploads.sh)

- Creates compressed `.tar.gz` archives from either host `UPLOADS_ROOT` or container `/app/uploads` (`infrapulse-prod-backend`, `infrapulse-backend`, or `BACKEND_CONTAINER`).
- Generates `<archive>.sha256` and rotates expired `.tar.gz` / `.sha256` artifacts past `RETENTION_DAYS` (default `30` days).

```bash
# Host storage directory backup
UPLOADS_ROOT=/data/infrapulse/uploads ./scripts/backup-uploads.sh /var/backups/infrapulse/uploads

# Container volume backup
./scripts/backup-uploads.sh ./backups/uploads
```

---

## 3. Verification-First Restore Procedure

Script: [`scripts/restore-postgres.sh`](../scripts/restore-postgres.sh)

1. **Mandatory Integrity Gate**: Verifies `<dump>.sha256` (`REQUIRE_CHECKSUM=true` default) before touching the target database. Restore aborts immediately on missing or mismatched checksums.
2. **Pre-Restore Snapshot**: Capture an emergency backup of the existing target database (if reachable) before executing destructive `--clean --if-exists` restore operations.
3. **Database Restore**:
   ```bash
   ./scripts/restore-postgres.sh ./backups/postgres/infrapulse_infrapulse_db_20261220T150000Z.dump
   ```
4. **Upload Store Restore**:
   - Extract the matching `infrapulse_uploads_<timestamp>.tar.gz` archive into the backend uploads directory (`UPLOADS_ROOT` / `/app/uploads`) after verifying `.tar.gz.sha256`.
5. **Post-Restore Application & Audit Verification**:
   - Allow Spring Boot Flyway startup check (`V1`–`V24` checksum & version validation) to complete.
   - Verify `/actuator/health`, `/api/public/v1/projects`, and `/api/v1/notifications`.
   - Confirm append-only audit chain integrity and row counts (`users`, `projects`, `work_assignments`, `tenders`, `platform_notifications`).

---

## 4. Recommended Schedule & Recovery Drill Checklist

- **Scheduled Frequency**: Daily full PostgreSQL + uploads archive minimum; hourly or pre-deployment snapshots prior to Flyway schema upgrades or SmartBid award cutovers.
- **Quarterly DR Drill**:
  1. Generate fresh PostgreSQL dump + uploads tarball on staging.
  2. Intentionally verify `.sha256` tampering rejection test (`REQUIRE_CHECKSUM=true`).
  3. Restore into clean empty Postgres instance + empty uploads mount.
  4. Verify zero broken `/api/v1/smartbid/...`, evidence file downloads, or `V24` notification records.
