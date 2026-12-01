# AI CV & Resume Builder Monorepo

Turborepo monorepo for the Cambodia-first (Khmer + English, KHQR) SaaS CV & Resume Builder.

## Workspace Layout
- `apps/web` — Public site & CV builder (Next.js)
- `apps/api` — Backend API & workers (NestJS + Prisma)
- `apps/admin` — Admin dashboard (Next.js)
- `packages/ui` — Shared UI components
- `packages/resume-schema` — Template-independent Resume JSON schema
- `packages/template-engine` — HTML/CSS template renderer
- `packages/pdf` — Playwright A4 PDF export package
- `packages/types` — Shared TypeScript types
- `packages/config` — Shared configuration presets

## Local Setup
1. Copy `.env.example` to `.env` and fill in required values.
2. Start PostgreSQL and Redis:
   ```bash
   docker compose up -d
   ```
3. Install dependencies and verify workspace scripts:
   ```bash
   npm install
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   ```
