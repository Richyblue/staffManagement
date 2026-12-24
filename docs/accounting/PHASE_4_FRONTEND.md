# Phase 4 — Accounting Dashboard

## Scope
Adds the accounting interface to the existing Staff Management System frontend. This is not a separate application.

## Files
- `src/pages/Accounting.js`: dashboard, filters, summary cards, branch contribution, period management, ledger listing, draft posting and posted-entry void controls.
- `src/App.js`: registers `/accounting` behind the existing token-based `ProtectedRoute`.
- `src/components/Adminsidebar.js`: adds the Accounting Dashboard navigation item.

## API integration
Uses the existing `REACT_APP_BASE_URL` environment variable and bearer token from local storage. Calls the Phase 3 API:
- `GET /api/v1/accounting/branches`
- `GET /api/v1/accounting/periods`
- `POST /api/v1/accounting/periods`
- `POST /api/v1/accounting/periods/:id/close`
- `GET /api/v1/accounting/entries`
- `POST /api/v1/accounting/entries`
- `POST /api/v1/accounting/entries/:id/post`
- `POST /api/v1/accounting/entries/:id/void`
- `GET /api/v1/accounting/reports/summary`

## Accounting presentation rules
- Company share / BALANCE = gross service work less staff commission.
- Tips, collections and staff deductions are displayed separately.
- Collection variance is described as a reconciliation difference, not profit.
- Operating profit is displayed using the backend summary calculation: company share less direct branch expenses and shared overhead.
- Only posted entries feed summary reports; new entries are drafts until posted.
- Voiding a posted entry requires a reason and preserves the backend audit record.

## Important prerequisites and limitations
1. The Phase 2 SQL migration must be manually applied to the target MySQL database after a verified backup. The frontend does not run migrations.
2. The Phase 3 API must be deployed and reachable through `REACT_APP_BASE_URL`.
3. The existing ProtectedRoute checks for a token only. Actual admin authorization remains enforced by the backend accounting routes.
4. No frontend build, browser test, API integration test, migration, or production deployment was run as part of this GitHub edit. Verify in a development deployment before using live financial records.
5. The initial entry form accepts a staff database ID rather than looking up staff names; staff directory selection can be added after confirming the staff API response and role access.
