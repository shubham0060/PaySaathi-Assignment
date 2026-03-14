# PaySaathi Integration Service

This project is a backend integration service built for the Takaada take-home. It pulls customer, invoice, and payment data from an accounting provider, stores that data in PostgreSQL, and exposes APIs for receivables insights.

The code supports two providers:

- `mock` for zero-setup local verification
- `stripe` for real API integration in test mode

## Quick start

1. Copy `.env.example` to `.env`.
2. Set provider mode in `.env`:
  - `DEFAULT_PROVIDER=mock` for local-only testing, or
  - `DEFAULT_PROVIDER=stripe` and provide `STRIPE_SECRET_KEY` for Stripe test mode.
3. Install packages:
  `npm install`
4. Start PostgreSQL:
	`docker compose up -d`
5. Apply schema migrations:
	`npm run migrate`
6. Start the API:
	`npm run dev`

Server URL: `http://127.0.0.1:3000`

## Useful commands

- `npm run dev` - run the service in watch mode.
- `npm run build` - compile TypeScript.
- `npm run migrate` - run SQL migrations.
- `npm run seed:stripe` - seed 10 demo customers and invoices in Stripe test mode.
- `npm test` - run unit, integration, and API tests.
- `npm run lint` - run static checks.
- `npm run format:check` - check formatting.

## Real provider (Stripe test mode)

The service can run against Stripe as a real provider.

1. Set these values in `.env`:
  - `DEFAULT_PROVIDER=stripe`
  - `STRIPE_SECRET_KEY=sk_test_...`
2. Seed Stripe test data:
  - `npm run seed:stripe`
3. Trigger sync:

```powershell
Invoke-RestMethod -Method POST -Uri http://127.0.0.1:3000/api/sync -ContentType "application/json" -Body "{}"
```

Notes:

- The seed script creates 10 demo customers with invoices via Stripe API.
- Existing local PostgreSQL data remains unless you clear tables first.

## What is implemented

- Layered service design (`domain`, `application`, `infrastructure`, `presentation`).
- PostgreSQL persistence for customers, invoices, payments, and sync run history.
- Idempotent sync using stable external IDs.
- Mock provider data that covers:
  - unpaid invoices
  - partially paid invoices
  - fully paid invoices
  - overdue invoices
  - zero-balance customer
- Stripe provider with metadata-based scoping to isolate seeded demo records.
- Insights APIs for outstanding balances and overdue invoices.
- Automated test suite (unit + integration + end-to-end).

## Project layout

- `src/domain` - core types, repository contracts, receivables calculations.
- `src/application` - use cases (sync + insights orchestration).
- `src/infrastructure` - DB access, migrations runner, provider implementations.
- `src/presentation` - HTTP routes and request parsing.
- `migrations` - SQL schema migrations.
- `tests` - unit, integration, and e2e tests.
- `docs` - architecture and API details.

## Demo flow

1. Trigger sync:

```powershell
Invoke-RestMethod -Method POST -Uri http://127.0.0.1:3000/api/sync -ContentType "application/json" -Body "{}"
```

2. Fetch customer summaries:

```powershell
Invoke-RestMethod -Method GET -Uri "http://127.0.0.1:3000/api/customers/receivables?asOf=2026-03-14"
```

3. Fetch overdue invoices:

```powershell
Invoke-RestMethod -Method GET -Uri "http://127.0.0.1:3000/api/invoices/overdue?asOf=2026-03-14"
```

4. Check a single customer:

```powershell
Invoke-RestMethod -Method GET -Uri "http://127.0.0.1:3000/api/customers/cust-clear/receivables?asOf=2026-03-14"
```

## Submission notes

- `.env`, `node_modules`, and build outputs are intentionally excluded from source control.
- The root endpoint `/` is not implemented by design; use `/health` for service checks.
- Sync is intentionally manual (`POST /api/sync`) to keep behavior explicit for evaluator review.

## Design decisions

- The provider is abstracted behind `ExternalAccountingProvider`.
- SQL repositories are explicit so query behavior is easy to review.
- Sync runs are tracked in `sync_runs` for visibility.
- Money is stored in integer cents to avoid floating-point errors.

## Assumptions and limits

- One currency per customer summary is assumed.
- Auth, queueing, caching, and deployment automation are intentionally out of scope.
- Retry handling is intentionally basic and can be expanded per provider SLA.

For deeper detail, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API.md](docs/API.md).