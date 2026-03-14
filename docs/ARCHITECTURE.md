# Architecture

## Goal

The service does two things reliably:

1. sync external accounting data into a local relational model
2. expose receivables insights from that local model

The architecture is intentionally simple and explicit so the data flow is easy to audit.

## Layers

- `domain`
	- core models
	- repository interfaces
	- pure receivables calculations
- `application`
	- use cases that coordinate sync and insight queries
- `infrastructure`
	- PostgreSQL repositories
	- migration runner
	- provider implementations (mock today, real provider later)
- `presentation`
	- Fastify routes and request parsing

The point of this split is to keep business rules independent from HTTP and SQL details.

## Sync pipeline

When `POST /api/sync` is called:

1. `RunSyncUseCase` creates a `sync_runs` record with `running` status.
2. The provider is read in pages (customers -> invoices -> payments).
3. Records are upserted by external ID.
4. Counters are updated for each entity type.
5. The run is marked `completed` or `failed`.

The order matters: payments depend on invoices, invoices depend on customers.

## Data model

- `customers`
	- one row per external customer
	- unique `external_id`
- `invoices`
	- linked to `customers`
	- includes issue date, due date, status, and total amount in cents
	- unique `external_id`
- `payments`
	- linked to both `customers` and `invoices`
	- stores payment amount in cents and payment timestamp
	- unique `external_id`
- `sync_runs`
	- operational history of sync attempts
	- includes status, counts, and error message

## Insights logic

Insights are derived from invoice totals minus aggregated payments.

- outstanding balance: `max(total - paid, 0)`
- open invoice: outstanding > 0
- overdue invoice: open and `due_date < asOf`

Calculations are done in domain helpers, not controllers.

## Why this approach

- SQL-first repositories keep query behavior explicit.
- Idempotent upserts make reruns safe.
- Provider abstraction keeps the codebase ready for a real integration contract.
- Integer cents avoid floating-point rounding issues.

## Known tradeoffs

- Sync is synchronous and manually triggered.
- No queue, scheduler, auth, or caching in baseline scope.
- Currency handling is intentionally strict (one currency per customer summary).