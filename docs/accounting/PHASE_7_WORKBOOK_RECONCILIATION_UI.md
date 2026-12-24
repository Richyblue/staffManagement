# Phase 7 — Workbook reconciliation UI

Frontend repository: `Richyblue/staffManagement`
Branch: `development/security-foundation`

## Delivered
- New protected route: `/accounting/workbook-review`.
- New screen: `src/pages/AccountingWorkbookReview.js`.
- Accounting dashboard link to the reconciliation screen.
- Screen loads the administrator's registered Google Sheets connections from `GET /api/v1/google-sheets/status`.
- Calls `POST /api/v1/accounting/workbook/preview` with the selected connection ID.
- Displays parsed records, branch matching / period review status, source worksheet / row / cell, parser warnings, and worksheets intentionally excluded from monetary accounting.
- Search and filters for unmatched branches, missing periods, reconciliation-only rows, and records requiring review.

## Safety
The screen is preview-only. It has no commit or post action. It makes clear that the Phase 6 preview endpoint does not create ledger entries. Weekly dates, staff ID matching and expense schedule reconciliation must be resolved before draft-import capability is added.

## Verification status
GitHub contents were checked after commit for the new screen, route registration and dashboard link. A local React production build and browser/API integration test were not run in this environment. The Phase 6 backend route must be deployed and the accounting SQL migration must be applied before the screen can return live data.
