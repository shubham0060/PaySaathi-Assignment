# API Reference

Base URL: `http://127.0.0.1:3000`

This API is intentionally small. Typical flow is:

1. trigger sync
2. read customer receivables
3. read overdue invoices

## 1) Health

### GET /health

Checks if the service is up and can query the database.

Example response:

```json
{
  "status": "ok"
}
```

## 2) Run sync

### POST /api/sync

Runs a manual sync against the provider configured in `.env`.

Important for PowerShell users: send JSON content type.

```powershell
Invoke-RestMethod -Method POST -Uri http://127.0.0.1:3000/api/sync -ContentType "application/json" -Body "{}"
```

Example response:

```json
{
  "data": {
    "id": "1",
    "providerName": "stripe",
    "status": "completed",
    "customersSynced": 3,
    "invoicesSynced": 4,
    "paymentsSynced": 2,
    "errorMessage": null,
    "startedAt": "2026-03-14T02:55:21.195Z",
    "completedAt": "2026-03-14T02:55:21.242Z"
  }
}
```

## 3) List recent sync runs

### GET /api/sync-runs?limit=10

Returns sync history, newest first.

Query params:

- `limit` (optional, default 10, max 50)

## 4) Customer receivables summary (all customers)

### GET /api/customers/receivables?asOf=2026-03-14

Returns outstanding and overdue balances grouped by customer.

Query params:

- `asOf` (optional, `YYYY-MM-DD`)

Example response:

```json
{
  "data": [
    {
      "customerExternalId": "cust-acme",
      "customerName": "Acme Retail",
      "outstandingBalance": {
        "currency": "INR",
        "cents": 210000,
        "value": "2100.00"
      },
      "overdueInvoiceCount": 2,
      "openInvoiceCount": 2,
      "overdueBalance": {
        "currency": "INR",
        "cents": 210000,
        "value": "2100.00"
      }
    }
  ],
  "meta": {
    "asOf": "2026-03-14T00:00:00.000Z"
  }
}
```

## 5) Customer receivables summary (single customer)

### GET /api/customers/:customerExternalId/receivables?asOf=2026-03-14

Returns summary for one customer.

Path params:

- `customerExternalId` (required)

Possible errors:

- `404` if the customer is not found in the computed summaries.

## 6) Overdue invoices

### GET /api/invoices/overdue?asOf=2026-03-14

Returns invoices that still have outstanding balance and have passed due date.

Query params:

- `asOf` (optional, `YYYY-MM-DD`)

Example response:

```json
{
  "data": [
    {
      "invoiceExternalId": "inv-1001",
      "invoiceNumber": "AC-1001",
      "customerExternalId": "cust-acme",
      "customerName": "Acme Retail",
      "dueDate": "2026-01-25",
      "daysOverdue": 48,
      "outstandingBalance": {
        "currency": "INR",
        "cents": 150000,
        "value": "1500.00"
      },
      "sourceStatus": "sent"
    }
  ],
  "meta": {
    "asOf": "2026-03-14T00:00:00.000Z"
  }
}
```