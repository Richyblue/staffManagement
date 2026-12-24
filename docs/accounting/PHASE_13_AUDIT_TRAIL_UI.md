# Phase 13 — Accounting Audit Trail UI

Adds a read-only admin audit history page with filters for entity type, action, entity ID, actor user ID and date range. Records are paginated and show timestamps, notes, and expandable before/after JSON snapshots. Route and sidebar/dashboard links use existing frontend access controls; backend endpoint applies accounting admin middleware.

Historical actions before audit logging was introduced are not backfilled. Actor IDs are shown without name resolution. No audit update/delete UI is provided.

Verification: GitHub source commits only; no CRA build, browser/API tests, or deployment performed.
