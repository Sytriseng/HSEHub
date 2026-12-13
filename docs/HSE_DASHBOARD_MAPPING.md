# HSE Dashboard Reference Mapping

## Source handling

The PowerPoint is the visual reference; its two slides are English and Chinese versions of the same dashboard. The Excel workbook is the structural and KPI reference. Its cached figures are not verified company records and must not be used as live HSE performance.

The workbook contains external links to the FY2026 HSE plan, monthly fire-extinguisher inspections, HSE statistics, and a 2025 legal register. Those source files were not opened or refreshed. The workbook also contains cached `#VALUE!` cells without stored formulas; their cause is unconfirmed. No explicit `#REF!` formula text was found.

The presentation is a July 2026 snapshot, while the workbook dashboard is an August 2026 snapshot. Several cached measures differ between them, including HSE-plan progress and man-hours. The fire-extinguisher totals also differ (112 versus 113). Do not import these values as actual records.

## Worksheet mapping

| Excel worksheet | HSEHUB destination | Database mapping | Fields and calculation / display |
|---|---|---|---|
| `HSE KPI DASHBOARD` | Existing dashboard | Derived from incident, training, inspection, legal, certificate, plan, and monthly-statistics records | Seven reference KPI cards; monthly incident trend, HSE-plan S-curve, incident classification, expiry, training, inspection, legal, and workforce summaries. |
| `Data` | None | None | Empty worksheet. |
| `HSE 关键绩效指标仪表板` | Same dashboard, Chinese localization | Same tables as English dashboard | Translation of the dashboard view; no distinct data model. |
| `KPI` | Dashboard KPI definitions | No separate table | HSE targets and cadence inform dashboard presentation. Quality KPIs are outside this HSE scope. |
| `SUMMARY HSE PLAN & AWARENESS` | HSE plan and training pages | `hse_plan_entries`; existing `hse_training` | Program, category, responsibility, frequency, month, planned/completed counts, and notes. Plan and actual cumulative curves are based on monthly counts. |
| `SUMMARY S&C` | Compliance / fire-safety summary | Derived from statutory, extinguisher, and machinery records | Expiry status counts and asset-type summaries. |
| `FE` | Fire extinguisher inventory | `hse_fire_extinguisher_assets`, `hse_fire_extinguisher_inspections` | Equipment, batch, serial, type, manufacture/expiry date, location, 10-year status, inspection result, tracking state, and remarks. |
| `PMA & PMT` | Machinery & CF Records | `hse_machinery_certificates` | Equipment, PMA/PMT type, DOSH number, expiry, status, and remarks. |
| `Statutory & Certification (S&C)` | Legal Compliance / certification tracker | `hse_statutory_certificates` | Category, item, certificate/license number, authority, issue/expiry dates, status, and remarks. |
| `HSE Statistics` | HSE statistics and dashboard trends | Existing `hse_incidents`; `hse_monthly_statistics` | Incident classifications, lost workdays, manpower, workdays, overtime, and reported man-hours. TRIF is `(LTI + MTC) / man-hours × 1,000,000`, per the selected KPI definition. |
| `Sheet1` | None | None | Empty worksheet. |
| `Legal Compliance` | Legal Compliance & ISO Management | `hse_legal_obligations` | Legislation, obligation, description, retention, dates, person in charge, Yes/No/N/A, and remarks. Compliance is Yes / (Yes + No); N/A is excluded. |

## Data integrity and display rules

- Every synthetic record is tagged `is_demo = true`. Dashboard and module APIs select either demo or actual records and never combine them.
- No workbook snapshot values are seeded as actual. Synthetic demo data is inserted only by the explicit `npm run seed:demo` command. It requires `NODE_ENV` not to be `production`, the confirmation value `HSEHUB_DEMO_SEED_CONFIRM=SEED_HSEHUB_DEMO_DATA`, the exact target database name in `HSEHUB_DEMO_SEED_DATABASE`, and an existing department UUID in `HSEHUB_DEMO_DEPARTMENT_ID`. It verifies the connected database and requires both `session_user` and `current_user` to be `hsehub_runtime`; it does not display the database URL or credentials. All inserts run in one transaction, are idempotent, and do not overwrite existing records.
- The major-incident KPI remains pending until the company supplies an approved classification rule.
- TRIF uses the selected per-million definition. A period with zero man-hours has no defined rate and must not be shown as a fabricated zero.
- Certificate expiry buckets are computed against the selected reporting date: expired, due within 30 days, due within 90 days, and valid thereafter. Exempt and not-applicable records are excluded from the compliance denominator.
- The reporting month and year drive all dashboard aggregates and charts.

## Implementation boundaries

The schema change is additive. It does not alter migration 001, the migration runner, or existing Phase 2 role checks. New runtime table grants are explicit and mirrored in the runtime-role allowlist. The migration is not executed against any database as part of this implementation.
