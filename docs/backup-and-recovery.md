# Database Backup, Recovery & Migration Safety Guide

This guide documents backup, restore, and Prisma migration safety procedures for the **CV Builder** PostgreSQL database (Supabase in staging/production; `docker-compose.yml` PostgreSQL 16 for local development and CI).

> **Source of truth:** All durable user, resume, template, payment, invoice, download, and audit data lives in PostgreSQL (`apps/api/prisma/schema.prisma`). Redis (`REDIS_URL`) is used only for transient queues/caching and does not require backup for data durability.

---

## 1. Environment & Connection Notes

- **`DATABASE_URL`**: Primary application connection string (uses Supabase pooler or local Postgres).
- **`DIRECT_URL`**: Direct/session connection string used by Prisma CLI (`migrate deploy`, `migrate status`) and `pg_dump`/`pg_restore`.
- **Supabase IPv4 note:** Supabase's `db.<project>.supabase.co:5432` direct host is IPv6-only. From IPv4-only workstations or CI runners, set both `DATABASE_URL` and `DIRECT_URL` to Supabase's **IPv4 Session Pooler** connection string (`?sslmode=require`) from the Supabase **Connect** panel.
- **Never commit `.env`, database passwords, or `.dump`/`.sql` backup files to Git.**

---

## 2. Backup Strategy

### A. Managed Backups (Supabase Production)
1. Enable **Daily Automated Backups** (and **Point-in-Time Recovery / PITR** when on Pro/production tier) in the Supabase Dashboard under **Database → Backups**.
2. Verify retention window and timezone alignment (ICT / `UTC+7` for Cambodia operations) before launch.
3. Retain object-storage assets (user profile photos, generated PDFs if persisted in R2/S3) with bucket versioning or lifecycle rules matching database retention.

### B. Pre-Migration & On-Demand Logical Backups (`pg_dump`)
Always take a fresh logical snapshot **before** running schema migrations or manual data fixes in staging/production:

```bash
# Using DIRECT_URL from an encrypted secret store / local shell (do not log credentials)
pg_dump "$DIRECT_URL" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file="cvbuilder-backup-$(date +%Y%m%d-%H%M%S).dump"
```

For local Docker development (`docker-compose.yml`):

```bash
docker compose exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-cvbuilder}" -d "${POSTGRES_DB:-cvbuilder}" --format=custom \
  > cvbuilder-local.dump
```

---

## 3. Restore & Verification Procedure

### A. Managed Restore (Supabase)
1. Prefer restoring into a **new/staging project or PITR timestamp** first rather than overwriting live production in place.
2. Validate data integrity (`User`, `Resume`, `ResumeVersion`, `Payment`, `Invoice`, `AuditLog`) and verify `_prisma_migrations` matches `apps/api/prisma/migrations/`.
3. Update `DATABASE_URL` / `DIRECT_URL` secrets and restart `apps/api` + workers once verified.

### B. Logical Restore (`pg_restore`)
Restore into a clean target database:

```bash
# 1. Verify target is empty or non-production before --clean
pg_restore "$TARGET_DIRECT_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  cvbuilder-backup-YYYYMMDD-HHMMSS.dump
```

For local Docker Postgres:

```bash
cat cvbuilder-local.dump | docker compose exec -T postgres \
  pg_restore -U "${POSTGRES_USER:-cvbuilder}" -d "${POSTGRES_DB:-cvbuilder}" --clean --if-exists --no-owner
```

### C. Post-Restore Health Checks
Run from the repository root (`cv-builder`):

```bash
# 1. Confirm all migrations (0001–0004+) are recorded cleanly
npx prisma migrate status --schema=apps/api/prisma/schema.prisma

# 2. Optional: re-run idempotent catalog seed (safe to run multiple times)
npm run db:seed -w @cv-builder/api

# 3. Verify API health endpoint
curl -fsS http://localhost:4000/health
```

---

## 4. Prisma Migration & Rollback Safety

Current ordered migrations in `apps/api/prisma/migrations/`:
1. `0001_init` — Core auth, profile, resume, template, payment, subscription, invoice, download, and audit tables.
2. `0002_sprint3_5_profile_work_fields` — `Profile.website` and `WorkExperience.technologies`.
3. `0003_sprint6_8_template_filters_and_export_status` — Marketplace filter columns/indexes on `Template` and `ExportStatus` job fields on `Download`.
4. `0004_sprint9_10_pricing_and_payment_idempotency` — `Template.priceCents`, `Payment.expiresAt`, and `Payment.idempotencyKey`.

### Production Deployment Rules
1. **Never run** `prisma migrate dev`, `prisma migrate reset`, or `prisma db push --force-reset` against staging or production.
2. **Always deploy** using:
   ```bash
   npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
   ```
3. **Prefer additive, backward-compatible migrations** (nullable columns or columns with safe `DEFAULT` values) so rolling deploys do not break running `apps/api` instances.
4. **If a migration fails mid-deploy:**
   - Check status: `npx prisma migrate status --schema=apps/api/prisma/schema.prisma`.
   - Inspect the failed migration's SQL and database state; fix or revert partial DDL manually if needed.
   - Mark the failed record cleanly only after verifying DB state:
     `npx prisma migrate resolve --rolled-back <migration_name> --schema=apps/api/prisma/schema.prisma`
   - Or restore from the pre-migration `pg_dump` snapshot taken in Section 2B.
5. **Reversing a bad release:** Rather than editing an already-applied migration folder, create a new forward rollback migration or restore from the pre-migration backup.

---

## 5. Recommended Operational Cadence

- **Before every production schema change:** Take a `pg_dump` snapshot + check `prisma migrate status`.
- **Monthly recovery drill:** Restore the latest backup into a disposable Postgres instance, run `prisma migrate deploy` + `seed.ts` twice to confirm idempotency, and verify row counts on `Template` (32 published presets), `User`, `Resume`, and `Payment`.
