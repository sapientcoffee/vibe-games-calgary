## Dev, 41 (Edmonton - Injured Ironworker)

**Definition of Done:** "One submission opens my claim, starts my income replacement, and books my first medical and physiotherapy assessment, so money is coming in and I only told what happened once."

### How It Works Today (As-Is)
- **The "Tell It Three Times" Trap:** Opening a claim with the Workers' Compensation Board of Alberta (WCB-Alberta, `https://www.wcb.ab.ca`) requires three separate matching reports under different statutory clocks: Dev must file the Worker Report of Injury (Form C060) via the myWCB app or web form; his employer must submit the Employer Report of Injury (Form C040) within 72 hours (penalties up to $25,000 for late filing); and his doctor must submit the Physician First Report (Form C050) within 48 hours (2 days under Section 34 of the Workers' Compensation Act).
- **Income, Treatment, and Return-to-Work Silos:** Until all three reports align, wage replacement (90% of net earnings up to the $110,900 annual maximum, targeting first payment within 14 days of registration) sits in limbo while bills arrive. Separate portals govern physiotherapy auto-entitlement, return-to-work duty to cooperate plans, and 27 weeks of job-protected Long-Term Illness and Injury Leave under Alberta Employment Standards (`https://www.alberta.ca/employment-standards`).
- **Honest Boundaries:** The first medical and physiotherapy assessment at an Edmonton Occupational Injury Service clinic requires an in-person clinical visit (`requires_human_interaction: true`, offering `Make an Appointment`). Preparing a backup federal Employment Insurance Sickness Benefits bridge with Service Canada (`https://www.canada.ca`) crosses into a federal department (`shares_data_externally: true`, offering a pre-populated printable paper form).

### Top Agentic CUJ (To-Be)
- **Trigger & Zero-Typing Intake:** Two event triggers can start or hydrate the workflow: (1) an automated proactive notification when the Emergency Department logs a workplace-injury visit against Dev's Alberta Health Care Insurance Plan (medical insurance) coverage, and (2) Dev recording a 45-second voice note describing his Edmonton job-site injury and uploading a smartphone photo of his emergency room discharge slip and latest paystub. Both inputs hydrate `citizen_profile` once ("Tell It Once") with incident details, employer contacts, earnings, and masked banking details.
- **Policy Grounding Domains:** `wcb.ab.ca`, `alberta.ca`, and `canada.ca` (verifying 72-hour employer and 48-hour physician reporting rules, 90% net wage replacement, Edmonton Occupational Injury Service clinic access, and federal Employment Insurance Sickness coordination).
- **Key Graph Pattern:** 1-to-Many Fan-Out (one voice narrative hydrates three statutory outbound payloads and unlocks Wave 2 payout and clinic booking via `wcb_claim_number`).
- **Plan Synthesis & Approval Gate:** Stage 1 (`research`) lists the exact forms, deadlines, and clinic options with public links and asks to build a plan. Stage 2 (`plan_review`) displays masked personal and banking details, external-sharing notices, and a single-tap citizen approval gate.
- **Topological Wave Execution:**
  - **Wave 1 (`hitl_consent`, Actor: `Alberta Direct Agent`):** `POST /ministries/wcb/worker-report` -> emits `wcb_claim_number`; `POST /ministries/wcb/employer-notice` dispatches the structured 72-hour employer notice draft -> emits `employer_notice_id`.
  - **Wave 2 (`hitl_consent` + `manual_in_person`, Actor: `Alberta Direct Agent` / `Dev + Edmonton Clinic`, Depends on: `wcb_worker_report`):** `POST /ministries/wcb/income-replacement` consumes `wcb_claim_number` -> emits `payout_schedule_id`; `POST /ministries/health/ois-appointment` (`manual_in_person`, `requires_human_interaction: true`) books the Edmonton assessment and links the 48-hour clinic report -> emits `ois_appointment_id`; `POST /ministries/federal/ei-sickness-bridge` (`shares_data_externally: true`, printable paper form option) prepares backup federal support -> emits `ei_bridge_ref`.
- **Done Receipt & Hero UI Payoff:** Unified receipt with claim number, estimated bi-weekly deposit date, confirmed Edmonton clinic time, and portable QR Reception Pass for direct billing. **Hero UI Payoff:** All three statutory clocks (Worker Report, 72-hour Employer Notice, 48-hour Clinic Report) turn green from one voice submission.

### Build-Ready Contract Seed
- **Mock FastAPI Endpoints (5):**
  - `POST /ministries/wcb/worker-report` - Incident narrative + masked worker profile -> Emits `wcb_claim_number`, consent-guarded.
  - `POST /ministries/wcb/employer-notice` - `wcb_claim_number` + supervisor contact -> Emits `employer_notice_id` (Form C040 prompt), consent-guarded.
  - `POST /ministries/wcb/income-replacement` - `wcb_claim_number` + paystub + masked direct deposit -> Emits `payout_schedule_id` (90% net estimate), consent-guarded.
  - `POST /ministries/health/ois-appointment` - `wcb_claim_number` + Edmonton clinic slot -> Emits `ois_appointment_id` + QR Reception Pass, consent-guarded.
  - `POST /ministries/federal/ei-sickness-bridge` - `wcb_claim_number` + Record of Employment flag -> Emits `ei_bridge_ref` (electronic or printable paper form), consent-guarded.
- **Plain-Language Glossary (No Bare Acronyms):**
  - `Workers' Compensation Board of Alberta` (WCB-Alberta; Forms C060, C040, C050)
  - `Occupational Injury Service clinic` (OIS clinic)
  - `Employment Insurance Sickness Benefits` (Service Canada)
  - `Alberta Employment Standards` (Long-Term Illness and Injury Leave)
  - `Statement of Benefits` (Canada Revenue Agency Form T5007)
- **Recommended Anti-Scope:**
  - Multi-week physiotherapy extension appeals and surgical pre-approval workflows.
  - Occupational Health and Safety serious-incident investigation filing for employers.
  - Live Alberta Open Data proxy lookups (locked out of scope for Pass 1).
