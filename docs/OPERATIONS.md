# Operational checks — VΛRDEN Studio

Run the following read-only query in the authorized Supabase SQL Editor. Do not expose it through a public web API, and do not publish query results or backups in this repository. A receipt task is not a fiscal receipt. Reconcile manually issued receipts by their actual receipt identifiers; do not generate duplicates.

```sql
select
  (select count(*) from public.vars_live_orders where status='succeeded') as paid_orders,
  (select coalesce(sum(price),0) from public.vars_live_orders where status='succeeded') as gross_rub,
  (select coalesce(sum(refunded_kopecks),0)/100.0 from public.vars_paid_crystal_refunds) as refunded_rub,
  (select count(*) from public.vars_live_orders where status in ('creating','pending')) as unfinished_orders,
  (select count(*) from public.vars_live_orders where status='canceled') as canceled_orders,
  (select count(*) from public.vars_npd_receipt_tasks where sale_status='pending') as receipt_tasks_pending,
  (select count(*) from public.vars_npd_receipt_tasks where refund_kopecks>refund_receipt_kopecks) as refund_receipt_tasks_pending,
  (select count(*) from public.vars_manual_checkout_access where expires_at>now()) as authorized_test_accounts,
  (select live_enabled from public.vars_payment_launch where singleton=true) as live_enabled,
  (select receipts_ready from public.vars_payment_launch where singleton=true) as receipts_flag;
```

## Release gates
- Verify NPD partner authorization and end-to-end issuance/return handling before general checkout access. Keep the existing payment provider until verified. A configuration flag is not proof of receipt integration.
- Review seller's rights and NPD eligibility with qualified Russian counsel. No assumed assignment of rights.
- Confirm Russian personal-data localization, transfer requirements, lawful processing, retention and deletion before public registration; migrate only with verified backups and recovery plan.
- Configure custom SMTP and abuse prevention before opening registration.
- Export schema, auth and app data with authorized Supabase CLI tools to encrypted private storage; restore in an isolated environment before relying on backups. Never commit secrets, user data or database dumps.
- Test payment completion, repeated callbacks, canceled orders, duplicate protection, full/partial refunds and receipt adjustments in test mode first. Run a separately authorized controlled real purchase after receipt integration.
- Verify asset provenance, distribution terms, store policies, load limits and uptime before public launch.
