# Phase 12 — Staff Tips & Payouts Dashboard

Adds a staff-tip operations page to the existing React application.

- Staff search through the protected accounting staff directory.
- Branch selection and unallocated posted tip pool display.
- Draft tip allocation and payout request creation.
- Staff-by-branch payable balances.
- Pending allocation and payout queues with explicit approve-and-post actions.
- Existing ProtectedRoute is used; backend accounting routes remain administrator-only.

Only posted records appear in payable balances. Draft allocations reserve branch pool capacity but are not payable until posted. Payout requests are not counted as paid until posted and backend validates available balance at posting. No automatic allocation of workbook tip totals is performed.

API: GET branches/staff/tip pool/balances/draft entries; POST allocations/payout requests/entry posting.

Verification: source files committed to development/security-foundation. No local dependency install, CRA build, browser test, API integration test, migration, or deployment was run. Accounting SQL migration remains a prerequisite for live use.
