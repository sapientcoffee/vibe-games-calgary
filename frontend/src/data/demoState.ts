import type {
  AppointmentOption,
  BookedAppointment,
  CommunicationPreset,
  CommunicationProfile,
  WorkflowState,
} from "../types/workflow";

export const COMMUNICATION_PRESETS: Record<
  CommunicationPreset,
  Omit<CommunicationProfile, "hands_free_mode">
> = {
  young_adult_18: {
    preset: "young_adult_18",
    age: 18,
    label: "First-Time Worker (Age 18)",
    short_label: "Age 18",
    audience_summary:
      "Direct, encouraging, short sentences; explains workplace coverage from scratch.",
    tone_guidance:
      "Speak to an 18-year-old first-time worker in warm, straightforward, encouraging language.",
  },
  standard_41: {
    preset: "standard_41",
    age: 41,
    label: "Standard Plain Language (Age 41)",
    short_label: "Age 41",
    audience_summary:
      "Clear, calm, action-oriented plain language with no bare acronyms.",
    tone_guidance:
      "Speak to a 41-year-old skilled tradesperson in clear, calm, practical plain language.",
  },
  older_adult_60: {
    preset: "older_adult_60",
    age: 60,
    label: "Detailed & Unhurried (Age 60)",
    short_label: "Age 60",
    audience_summary:
      "Respectful, structured, unhurried steps with paper, phone, and in-person options.",
    tone_guidance:
      "Speak to a 60-year-old experienced worker in respectful, unhurried, reassuring plain language.",
  },
};

export const INITIAL_DEMO_STATE: WorkflowState = {
  session_id: "alberta-direct-dev-2026-001",
  plan_status: "idle",
  persona: {
    id: "dev-patel",
    name: "Dev Patel",
    age: 41,
    city: "Edmonton, Alberta",
    occupation: "Structural Ironworker",
    employer: "Northstar Structural Steel Ltd.",
    verified_account: true,
    preferred_language: "en",
  },
  acting_as: "self",
  personas: [
    {
      id: "self",
      label: "Dev Patel (Verified Account)",
      relationship: "Injured Worker",
      city: "Edmonton, Alberta",
    },
    {
      id: "delegate-priya",
      label: "Priya Patel (Authorized Family Delegate)",
      relationship: "Spouse helping manage claim and appointments",
      city: "Edmonton, Alberta",
    },
  ],
  delegate_access: {
    delegate_id: "delegate-priya",
    delegate_name: "Priya Patel",
    relationship: "Dev's wife (Authorized Family Delegate)",
    scope_case_id: "case-wcb-2026-001",
    scope_case_number: "AB-WCB-2026-4189",
    scope_title: "Edmonton Job-Site Workplace Injury Claim & Income Support",
    scope_description:
      "Priya Patel (Dev's wife) has permission to act on Dev's behalf for dealing with this workplace injury issue only (Case AB-WCB-2026-4189). She cannot view or manage unrelated provincial records, tax filings, or other cases.",
    granted_at: "2026-12-02T22:10:00Z",
    status: "active",
    revoked_at: null,
  },
  communication_profile: {
    ...COMMUNICATION_PRESETS.standard_41,
    hands_free_mode: false,
  },
  citizen_profile: {
    source:
      "Royal Alexandra Hospital Emergency Department visit logged against Alberta Health Care Insurance Plan + Voice note (45 seconds) + discharge slip and recent paystub",
    narrative_summary:
      "Injured lower back and right shoulder while securing steel beams on an Edmonton commercial job site last Tuesday at 10:15 AM. Treated at Royal Alexandra Hospital Emergency Department and advised to start physiotherapy and stop heavy lifting.",
    er_visits: [
      {
        id: "er-visit-rah-2026-12-02",
        visit_id: "RAH-ED-2026-88412",
        facility: "Royal Alexandra Hospital Emergency Department (Edmonton)",
        arrived_at: "2026-12-02T18:08:00Z",
        discharged_at: "2026-12-02T21:42:00Z",
        arrived_label: "Tuesday, Dec 2, 2026 at 11:08 AM MST",
        discharged_label: "Tuesday, Dec 2, 2026 at 2:42 PM MST",
        attending_physician: "Dr. Nadia Okafor, MD, CCFP(EM)",
        triage_level: "CTAS Level 3 - Workplace Injury",
        clinical_summary:
          "Acute lumbar strain (L4-L5) and right rotator cuff sprain; X-rays negative for fracture. Cleared for outpatient physiotherapy with no heavy lifting (> 5 kg).",
        report_image_url: "/documents/er-medical-report.svg",
        report_title:
          "Royal Alexandra Hospital Emergency Department Medical Report (RAH-ED-2026-88412)",
      },
    ],
    verified_fields: [
      {
        key: "full_name",
        label: "Full Legal Name",
        masked_value: "Dev Patel",
        verified: true,
        shared_with: [
          "Workers' Compensation Board of Alberta",
          "Edmonton Occupational Injury Service Clinic",
        ],
      },
      {
        key: "health_care_number",
        label: "Alberta Health Care Insurance Plan Number",
        masked_value: "*****-4821",
        verified: true,
        shared_with: [
          "Workers' Compensation Board of Alberta",
          "Edmonton Occupational Injury Service Clinic",
        ],
      },
      {
        key: "er_visit_timestamp",
        label: "Emergency Department Visit Timestamp",
        masked_value:
          "Dec 2, 2026, 11:08 AM - 2:42 PM MST (Royal Alexandra Hospital)",
        verified: true,
        shared_with: [
          "Workers' Compensation Board of Alberta",
          "Edmonton Occupational Injury Service Clinic",
        ],
      },
      {
        key: "incident_date_location",
        label: "Injury Date and Location",
        masked_value: "Last Tuesday, 10:15 AM - Downtown Edmonton Steel Site",
        verified: true,
        shared_with: [
          "Workers' Compensation Board of Alberta",
          "Northstar Structural Steel Ltd.",
        ],
      },
      {
        key: "net_weekly_earnings",
        label: "Verified Net Bi-Weekly Earnings (from Paystub)",
        masked_value: "$2,378 bi-weekly (90% replacement estimate: $2,140)",
        verified: true,
        shared_with: ["Workers' Compensation Board of Alberta"],
      },
      {
        key: "direct_deposit_account",
        label: "Direct Deposit Bank Account",
        masked_value: "Transit ****9 - Account ****7342",
        verified: true,
        shared_with: ["Workers' Compensation Board of Alberta"],
      },
      {
        key: "supervisor_contact",
        label: "Site Supervisor Contact",
        masked_value: "Marco Vance (Safety Lead, Northstar Structural Steel Ltd.)",
        verified: true,
        shared_with: ["Workers' Compensation Board of Alberta"],
      },
    ],
  },
  emitted_artifacts: {
    intake_submission_id: "AD-INTAKE-2026-8841",
  },
  proactive_next_step: {
    visible: true,
    badge: "Action Needed - Time-Sensitive Clocks",
    title:
      "Emergency Department workplace injury visit detected - finish your claim from one summary",
    summary:
      "Royal Alexandra Hospital Emergency Department logged a workplace injury visit against your Alberta Health Care Insurance Plan coverage, and your voice note, discharge slip, and paystub are attached. Review what needs to be done to start your Workers' Compensation Board of Alberta claim, 90% net wage replacement, and first Edmonton clinic assessment.",
    cta_label: "Review & Start",
    estimated_time: "Under 2 minutes",
  },
  metrics: {
    forms_eliminated: 3,
    statutory_clocks_tracked: 3,
    estimated_biweekly_benefit: "$2,140",
    target_first_payment_days: 14,
    steps_completed: 0,
    steps_total: 5,
  },
  thoughts: [
    "Checked Workers' Compensation Board of Alberta rules: Worker Report of Injury (Form C060), 72-hour Employer Report of Injury (Form C040), and 48-hour Physician First Report (Form C050) must match before wage replacement flows.",
    "Verified 2026 wage replacement rate: 90% of net earnings up to the $110,900 annual maximum, targeting first payment within 14 days of claim registration.",
    "Identified two honest boundaries: the first clinical assessment requires an in-person Edmonton Occupational Injury Service clinic visit, and optional federal Employment Insurance Sickness Benefits crosses to Service Canada with a printable paper form option.",
  ],
  messages: [
    {
      id: "msg-welcome-1",
      role: "assistant",
      response_type: "chat",
      timestamp: "2026-12-09T19:50:00Z",
      content:
        "Welcome back, Dev. I can help you open your Workers' Compensation Board of Alberta claim, set up your income replacement, and book your first Edmonton assessment without repeating your story across separate forms. Tell me what happened or ask what needs to be done first.",
      citations: [
        {
          label: "Workers' Compensation Board of Alberta - Report an Injury",
          url: "https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html",
        },
      ],
      offer_plan_build: false,
    },
  ],
  demo_chat_replies: [
    {
      turn: 1,
      trigger_hint: "research",
      response_type: "research",
      offer_plan_build: true,
      content:
        "I checked the current provincial and federal rules for an Edmonton workplace injury. Nothing has been submitted yet. Here is what needs to be done to get your claim open and income flowing:\n\n1. Open your Worker Report of Injury (Form C060) with the Workers' Compensation Board of Alberta using your single incident summary.\n2. Trigger the 72-hour Employer Report of Injury (Form C040) notice for Northstar Structural Steel Ltd. so your claim does not stall waiting on employer confirmation.\n3. Activate 90% net wage replacement (up to the $110,900 annual maximum, targeting first payment within 14 days) using your paystub and masked direct deposit details.\n4. Book an in-person first medical and physiotherapy assessment at an Edmonton Occupational Injury Service clinic so the clinic can send the 48-hour Physician First Report (Form C050) directly.\n5. Optionally prepare a backup federal Employment Insurance Sickness Benefits bridge with Service Canada, either electronically or as a printable paper form you can mail yourself.\n\nWould you like me to build this into a step-by-step plan you can review before anything is sent?",
      citations: [
        {
          label: "Workers' Compensation Board of Alberta - Worker Claims",
          url: "https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html",
        },
        {
          label: "Alberta Employment Standards - Long-Term Illness and Injury Leave",
          url: "https://www.alberta.ca/long-term-illness-injury-leave",
        },
        {
          label: "Service Canada - Employment Insurance Sickness Benefits",
          url: "https://www.canada.ca/en/services/benefits/ei/ei-sickness.html",
        },
      ],
      thoughts: [
        "Researched Workers' Compensation Board of Alberta reporting timelines (72 hours employer, 48 hours physician).",
        "Confirmed no data has been submitted yet; holding in research stage until Dev asks to build the reviewable plan.",
      ],
    },
    {
      turn: 2,
      trigger_hint: "plan_review",
      response_type: "plan_review",
      offer_plan_build: false,
      content:
        "I have built your 5-step Workplace Injury Support plan in the panel on the right. Wave 1 opens your claim and sends the 72-hour employer notice draft. Once your claim number is issued, Wave 2 starts your 90% net income replacement, lets you book an in-person Edmonton Occupational Injury Service clinic appointment, and offers a printable paper form option for the federal Employment Insurance Sickness Benefits bridge. Nothing will run until you review your masked details and approve.",
      citations: [
        {
          label: "Workers' Compensation Board of Alberta - Wage Replacement",
          url: "https://www.wcb.ab.ca/claims/the-claims-process/benefits-and-payments.html",
        },
        {
          label: "Occupational Injury Service Clinics in Alberta",
          url: "https://www.wcb.ab.ca/health-care-providers/occupational-injury-service.html",
        },
      ],
      thoughts: [
        "Structured 5 dependency-aware steps across Wave 1 and Wave 2 using Dev's single verified profile.",
        "Attached Edmonton appointment slots to the in-person clinic step and a pre-populated printable paper form to the Service Canada bridge step.",
      ],
    },
    {
      turn: 3,
      trigger_hint: "chat",
      response_type: "chat",
      offer_plan_build: false,
      content:
        "Under Alberta Employment Standards, eligible workers who have been with their employer for at least 90 days are protected for up to 27 weeks of unpaid, job-protected Long-Term Illness and Injury Leave while recovering. Your Edmonton Occupational Injury Service clinic assessment is billed directly to the Workers' Compensation Board of Alberta using your QR Reception Pass, so you should not pay out of pocket at the front desk.",
      citations: [
        {
          label: "Alberta Employment Standards - Long-Term Illness and Injury Leave",
          url: "https://www.alberta.ca/long-term-illness-injury-leave",
        },
      ],
      thoughts: [
        "Answered Dev's follow-up question directly without triggering any form submissions.",
      ],
    },
  ],
  active_case_id: "case-wcb-2026-001",
  active_cases: [
    {
      id: "case-wcb-2026-001",
      case_number: "AB-WCB-2026-4189",
      title: "Edmonton Job-Site Workplace Injury Claim & Income Support",
      summary:
        "One intake summary coordinated across Workers' Compensation Board of Alberta claim registration, 72-hour employer notice, 90% net wage replacement, Edmonton clinic booking, and optional federal Employment Insurance Sickness Benefits bridge.",
      status: "awaiting_approval",
      updated_at: "2026-12-09T19:55:00Z",
      acting_as: "self",
      steps: [],
      pending_consent: {
        required: true,
        tool_name: "approve_workplace_injury_plan",
        plain_language_summary:
          "Approve sending your single verified injury summary to the Workers' Compensation Board of Alberta to open your claim, alert your employer's safety lead for the 72-hour report, and start your 90% net wage replacement calculation.",
        masked_pii: [
          "Full Name: Dev Patel",
          "Alberta Health Care Insurance Plan Number: *****-4821",
          "Direct Deposit: Transit ****9 - Account ****7342",
          "Employer: Northstar Structural Steel Ltd.",
        ],
      },
      qr_express_pass: {
        enabled: true,
        pass_code: "AB-OIS-2026-4189",
        clinic_name: "Select an Edmonton Occupational Injury Service clinic to confirm time",
        registry_checklist: [
          "Photo identification (Alberta driver's licence or identification card)",
          "Emergency Department discharge slip",
          "Show this QR Reception Pass at the front desk for direct billing to the Workers' Compensation Board of Alberta",
        ],
      },
      audit_receipts: [
        {
          id: "rcpt-intake-001",
          timestamp: "2026-12-09T19:52:00Z",
          agency: "Alberta Direct Intake Verification",
          action:
            "Captured single injury summary from voice note, discharge slip, and paystub",
          reference_id: "AD-INTAKE-2026-8841",
          status: "verified",
          data_shared:
            "Stored locally in your verified profile only; nothing sent to external ministries yet.",
        },
      ],
    },
    {
      id: "case-standards-2026-002",
      case_number: "AB-EMP-2026-3910",
      title: "Alberta Employment Standards Job-Protected Leave Confirmation",
      summary:
        "Generated plain-language summary of Dev's 27-week job-protected Long-Term Illness and Injury Leave rights under Alberta Employment Standards.",
      status: "completed",
      updated_at: "2026-12-08T16:20:00Z",
      acting_as: "self",
      steps: [
        {
          id: "step_emp_standards_notice",
          wave: 1,
          depends_on: [],
          agency: "Alberta Employment Standards",
          jurisdiction: "provincial",
          action:
            "Verify 27-week job-protected Long-Term Illness and Injury Leave eligibility",
          execution_mode: "auto_api",
          assigned_actor: "Alberta Direct Agent",
          required_inputs: ["employer_name"],
          emitted_artifacts: ["leave_summary_ref"],
          status: "completed",
          shares_data_externally: false,
          paper_form: null,
          requires_human_interaction: false,
          appointment_options: [],
          appointment: null,
          boundary_reason: null,
          policy_citation:
            "Alberta Employment Standards Code - Long-Term Illness and Injury Leave, https://www.alberta.ca/long-term-illness-injury-leave",
          receipt_id: "rcpt-emp-2026-3910",
        },
      ],
      pending_consent: {
        required: false,
        tool_name: "",
        plain_language_summary: "",
        masked_pii: [],
      },
      qr_express_pass: {
        enabled: false,
        pass_code: "",
        clinic_name: "",
        registry_checklist: [],
      },
      audit_receipts: [
        {
          id: "rcpt-emp-2026-3910",
          timestamp: "2026-12-08T16:20:00Z",
          agency: "Alberta Employment Standards",
          action: "Confirmed 27-week job-protected leave eligibility summary",
          reference_id: "AB-EMP-2026-3910",
          status: "completed",
          data_shared:
            "Employment duration confirmed (more than 90 days); no banking or medical details shared.",
        },
      ],
    },
  ],
  steps: [
    {
      id: "step_wcb_worker_report",
      wave: 1,
      depends_on: [],
      agency: "Workers' Compensation Board of Alberta",
      jurisdiction: "provincial_crown",
      action:
        "Submit Worker Report of Injury (Form C060) using your single verified incident summary",
      execution_mode: "hitl_consent",
      assigned_actor: "Alberta Direct Agent",
      required_inputs: ["incident_narrative", "health_care_number", "employer_name"],
      emitted_artifacts: ["wcb_claim_number"],
      status: "awaiting_approval",
      shares_data_externally: false,
      paper_form: null,
      requires_human_interaction: false,
      appointment_options: [],
      appointment: null,
      boundary_reason: null,
      policy_citation:
        "Workers' Compensation Act (Alberta) - Worker Report of Injury (Form C060), https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html",
      receipt_id: null,
    },
    {
      id: "step_wcb_employer_notice",
      wave: 1,
      depends_on: [],
      agency: "Workers' Compensation Board of Alberta & Employer Safety Lead",
      jurisdiction: "provincial_crown",
      action:
        "Send structured 72-hour Employer Report of Injury (Form C040) prompt to Northstar Structural Steel Ltd.",
      execution_mode: "hitl_consent",
      assigned_actor: "Alberta Direct Agent",
      required_inputs: ["incident_date_location", "supervisor_contact"],
      emitted_artifacts: ["employer_notice_id"],
      status: "awaiting_approval",
      shares_data_externally: false,
      paper_form: null,
      requires_human_interaction: false,
      appointment_options: [],
      appointment: null,
      boundary_reason: null,
      policy_citation:
        "Workers' Compensation Act (Alberta) - 72-Hour Employer Reporting Duty (Form C040), https://www.wcb.ab.ca/claims/report-an-injury/for-employers.html",
      receipt_id: null,
    },
    {
      id: "step_wcb_income_replacement",
      wave: 2,
      depends_on: ["step_wcb_worker_report"],
      agency: "Workers' Compensation Board of Alberta",
      jurisdiction: "provincial_crown",
      action:
        "Activate 90% net wage replacement direct deposit (estimated $2,140 bi-weekly) using your paystub",
      execution_mode: "hitl_consent",
      assigned_actor: "Alberta Direct Agent",
      required_inputs: [
        "wcb_claim_number",
        "net_weekly_earnings",
        "direct_deposit_account",
      ],
      emitted_artifacts: ["payout_schedule_id"],
      status: "pending",
      shares_data_externally: false,
      paper_form: null,
      requires_human_interaction: false,
      appointment_options: [],
      appointment: null,
      boundary_reason: null,
      policy_citation:
        "Workers' Compensation Board of Alberta - 90% Net Earnings Wage Replacement (2026 maximum $110,900), https://www.wcb.ab.ca/claims/the-claims-process/benefits-and-payments.html",
      receipt_id: null,
    },
    {
      id: "step_ois_clinic_appointment",
      wave: 2,
      depends_on: ["step_wcb_worker_report"],
      agency: "Edmonton Occupational Injury Service Clinic",
      jurisdiction: "provincial_health",
      action:
        "Book in-person medical and physiotherapy assessment to complete the 48-hour Physician First Report (Form C050)",
      execution_mode: "manual_in_person",
      assigned_actor: "Dev Patel + Edmonton Clinic",
      required_inputs: ["wcb_claim_number", "preferred_clinic_slot"],
      emitted_artifacts: ["ois_appointment_id"],
      status: "pending",
      shares_data_externally: false,
      paper_form: null,
      requires_human_interaction: true,
      appointment_options: [
        {
          id: "slot-edmonton-1",
          clinic_name: "Edmonton Central Occupational Injury Service Clinic",
          address: "10410 111 Avenue NW, Edmonton, AB",
          date: "Tomorrow",
          time: "9:30 AM",
          provider: "Dr. Hannah Cho & Physiotherapy Team",
        },
        {
          id: "slot-edmonton-2",
          clinic_name: "Southgate Occupational Injury Service Clinic",
          address: "5015 111 Street NW, Edmonton, AB",
          date: "Tomorrow",
          time: "2:15 PM",
          provider: "Dr. Marcus Bell & Physiotherapy Team",
        },
        {
          id: "slot-edmonton-3",
          clinic_name: "West Edmonton Occupational Injury Service Clinic",
          address: "17012 90 Avenue NW, Edmonton, AB",
          date: "Thursday",
          time: "10:00 AM",
          provider: "Dr. Priya Nair & Physiotherapy Team",
        },
      ],
      appointment: null,
      boundary_reason:
        "A licensed clinician must examine your injury in person to issue the 48-hour Physician First Report (Form C050) and approve your recovery plan.",
      policy_citation:
        "Workers' Compensation Act Section 34 - 48-Hour Physician First Report (Form C050), https://www.wcb.ab.ca/health-care-providers/occupational-injury-service.html",
      receipt_id: null,
    },
    {
      id: "step_federal_ei_bridge",
      wave: 2,
      depends_on: ["step_wcb_worker_report"],
      agency: "Service Canada (Federal Employment Insurance Sickness Benefits)",
      jurisdiction: "federal",
      action:
        "Prepare backup Employment Insurance Sickness Benefits coordination notice in case provincial wage review takes longer than 14 days",
      execution_mode: "hitl_consent",
      assigned_actor: "Alberta Direct Agent",
      required_inputs: ["wcb_claim_number", "net_weekly_earnings"],
      emitted_artifacts: ["ei_bridge_ref"],
      status: "pending",
      shares_data_externally: true,
      paper_form: {
        form_code: "SC-INS-5140-BRIDGE",
        form_title:
          "Employment Insurance Sickness Benefits - Workers' Compensation Coordination Form",
        recipient_agency:
          "Service Canada - Western Canada and Territories Processing Centre",
        mailing_address: "Service Canada, PO Box 245, Edmonton, AB T5J 2J1",
        prefilled_fields: [
          { label: "Applicant Name", value: "Dev Patel" },
          { label: "City and Province", value: "Edmonton, Alberta" },
          { label: "Employer Name", value: "Northstar Structural Steel Ltd." },
          { label: "Date Last Worked", value: "Last Tuesday" },
          {
            label: "Provincial Claim Status",
            value:
              "Workers' Compensation Board of Alberta claim initiated via Alberta Direct",
          },
        ],
        enclosures: [
          "Copy of Emergency Department discharge slip",
          "Employer Record of Employment (requested from Northstar Structural Steel Ltd.)",
        ],
        instructions:
          "Print, review, sign at the bottom, and mail to Service Canada in Edmonton if you prefer not to share your provincial claim summary electronically with the federal government.",
        chosen_paper_mail: false,
      },
      requires_human_interaction: false,
      appointment_options: [],
      appointment: null,
      boundary_reason:
        "This optional backup step crosses from the Province of Alberta to the Government of Canada (Service Canada). You can send it electronically with your approval or print and mail the pre-filled paper form yourself.",
      policy_citation:
        "Service Canada - Employment Insurance Sickness Benefits Coordination, https://www.canada.ca/en/services/benefits/ei/ei-sickness.html",
      receipt_id: null,
    },
  ],
  appointments: [],
  pending_consent: {
    required: true,
    tool_name: "approve_workplace_injury_plan",
    plain_language_summary:
      "Approve sending your single verified injury summary to the Workers' Compensation Board of Alberta to open your claim, alert your employer's safety lead for the 72-hour report, and start your 90% net wage replacement calculation.",
    masked_pii: [
      "Full Name: Dev Patel",
      "Alberta Health Care Insurance Plan Number: *****-4821",
      "Direct Deposit: Transit ****9 - Account ****7342",
      "Employer: Northstar Structural Steel Ltd.",
    ],
  },
  conflicts: [
    {
      id: "conflict-employer-address",
      field_label: "Employer Legal Name & Payroll Office",
      options: [
        {
          value: "Northstar Structural Steel Ltd. (Edmonton Yard - from recent paystub)",
          source: "Uploaded Paystub",
        },
        {
          value:
            "Northstar Industrial Holdings Inc. (Nisku Head Office - from provincial employer registry)",
          source: "Alberta Employer Registry",
        },
      ],
      affected_services: [
        "Workers' Compensation Board of Alberta Claim Registration",
        "72-Hour Employer Report of Injury Notice",
      ],
      resolved: false,
      selected_value: null,
    },
  ],
  connected_services: [
    {
      id: "svc-ab-account",
      ministry: "Service Alberta and Red Tape Reduction",
      service_name: "Alberta.ca Verified Account & Family Delegate Access",
      jurisdiction: "provincial",
      status: "connected",
      channels: ["api", "mcp"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Provides your verified identity, reusable Tell It Once profile, and scoped permission for family delegates like Priya Patel.",
      data_scope:
        "Legal name, verified residential address, contact preferences, and active delegate scopes.",
      connector_detail:
        "Direct System Interface (API): /workflow-state and Model Context Protocol (MCP): alberta-gov-plugin",
      connected_at: "2026-11-14T16:20:00Z",
      can_toggle: false,
      in_person_location: null,
    },
    {
      id: "svc-ab-wcb",
      ministry: "Workers' Compensation Board of Alberta",
      service_name:
        "Workplace Injury Claims, Employer Notice & Wage Replacement",
      jurisdiction: "provincial",
      status: "connected",
      channels: ["api", "mcp"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Submits Worker Report of Injury (Form C060), triggers the 72-hour employer notice, and sets up 90% net wage replacement payments.",
      data_scope:
        "Injury summary, employer name, verified paystub earnings, and masked direct deposit routing.",
      connector_detail:
        "Direct System Interface (API): /ministries/wcb/* and Model Context Protocol (MCP): run_citizen_workflow",
      connected_at: "2026-12-02T22:15:00Z",
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-ab-health-ahcip",
      ministry: "Alberta Health & Alberta Health Services",
      service_name:
        "Alberta Health Care Insurance Plan & Emergency Department Records",
      jurisdiction: "provincial",
      status: "connected",
      channels: ["api"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Verifies provincial health coverage and receives Emergency Department discharge timestamps such as your Royal Alexandra Hospital visit.",
      data_scope:
        "Masked Alberta Health Care Insurance Plan number and workplace-injury Emergency Department visit summary.",
      connector_detail:
        "Direct System Interface (API): /webhook/proactive-trigger",
      connected_at: "2026-11-14T16:25:00Z",
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-ab-ois-clinic",
      ministry: "Alberta Health Services",
      service_name:
        "Occupational Injury Service Clinics & Physiotherapy Assessment",
      jurisdiction: "provincial",
      status: "connected",
      channels: ["api", "manual_in_person"],
      requires_manual_in_person: true,
      manual_in_person_reason:
        "Clinic slot booking and your QR Reception Pass are digital, but a hands-on physical examination by an Edmonton clinician is required in person to issue the 48-hour Physician First Report (Form C050).",
      description:
        "Reserves priority Edmonton clinic appointments and prepares direct billing so you pay nothing at the front desk.",
      data_scope:
        "Claim number, injury area summary, and preferred clinic time slot.",
      connector_detail:
        "Direct System Interface (API): /ministries/health/ois-appointment + In-Person Clinical Exam",
      connected_at: "2026-12-02T22:18:00Z",
      can_toggle: true,
      in_person_location:
        "Edmonton Occupational Injury Service Clinic (Downtown or Southside)",
    },
    {
      id: "svc-ab-treasury",
      ministry: "Treasury Board and Finance",
      service_name: "Alberta Direct Deposit & Benefit Payments",
      jurisdiction: "provincial",
      status: "connected",
      channels: ["api"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Maintains verified banking coordinates so approved provincial income replacement and benefit payments deposit directly.",
      data_scope:
        "Masked transit and account number shared only with authorized provincial payment teams.",
      connector_detail:
        "Direct System Interface (API): /ministries/wcb/income-replacement",
      connected_at: "2026-11-14T16:30:00Z",
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-ab-employment-standards",
      ministry: "Jobs, Economy and Trade",
      service_name:
        "Employment Standards & Occupational Health and Safety",
      jurisdiction: "provincial",
      status: "available",
      channels: ["api"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Checks job-protected injury leave rights, modified-duty rules, and workplace safety reporting obligations in Alberta.",
      data_scope:
        "Employer legal name, incident date, and job-protected leave eligibility inquiry.",
      connector_detail:
        "Direct System Interface (API): Employment Standards Connector (Ready to Connect)",
      connected_at: null,
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-ab-scss-aish",
      ministry: "Seniors, Community and Social Services",
      service_name:
        "Assured Income for the Severely Handicapped & Income Support",
      jurisdiction: "provincial",
      status: "available",
      channels: ["mcp"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Screens eligibility for longer-term provincial disability or emergency income support if recovery prevents returning to work.",
      data_scope:
        "Household income bracket and medical duration summary (only if you choose to connect).",
      connector_detail:
        "Model Context Protocol (MCP): alberta-social-supports-mcp (Ready to Connect)",
      connected_at: null,
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-ab-apprenticeship",
      ministry: "Advanced Education",
      service_name: "Apprenticeship and Industry Training (Skilled Trades)",
      jurisdiction: "provincial",
      status: "available",
      channels: ["mcp"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Links your Red Seal ironworker trade record to explore modified-duty training grants or retraining bursaries if needed.",
      data_scope:
        "Trade certificate status and Alberta apprenticeship identification number.",
      connector_detail:
        "Model Context Protocol (MCP): alberta-trades-mcp (Ready to Connect)",
      connected_at: null,
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-ab-registry-agents",
      ministry: "Transportation and Economic Corridors",
      service_name:
        "Alberta Registry Agents (Driver's Licence & Medical Fitness)",
      jurisdiction: "provincial",
      status: "manual_only",
      channels: ["manual_in_person"],
      requires_manual_in_person: true,
      manual_in_person_reason:
        "Submitting a physician-signed medical fitness-to-drive form, updating photo identification, or verifying original identity documents must be completed in person at an Alberta Registry Agent office.",
      description:
        "Handles physical photo identification renewals, commercial licence medical clearances, and in-person identity verification.",
      data_scope:
        "No automatic electronic sharing; bring original photo identification and signed medical forms in person.",
      connector_detail:
        "Manual / In-Person Service Only (Alberta Registry Agent Counter)",
      connected_at: null,
      can_toggle: false,
      in_person_location:
        "Any Authorized Alberta Registry Agent Office in Edmonton",
    },
    {
      id: "svc-fed-service-canada-ei",
      ministry: "Service Canada (Government of Canada)",
      service_name: "Employment Insurance Sickness Benefits Bridge",
      jurisdiction: "federal",
      status: "available",
      channels: ["api", "mcp"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Prepares a backup federal Employment Insurance Sickness Benefits application in case provincial wage replacement is delayed. You can also opt for a printable paper form to mail instead.",
      data_scope:
        "Claim status, employer payroll record, and injury date (explicit cross-government approval required).",
      connector_detail:
        "Direct System Interface (API): /ministries/federal/ei-sickness-bridge and Model Context Protocol (MCP): canada-benefits-mcp",
      connected_at: null,
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-fed-cra",
      ministry: "Canada Revenue Agency (Government of Canada)",
      service_name: "Income Verification & T4 Earnings Sync",
      jurisdiction: "federal",
      status: "available",
      channels: ["api"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Confirms prior-year T4 employment earnings so you do not have to gather paper tax slips for benefit calculations.",
      data_scope:
        "Verified annual net employment income only; full tax return history stays withheld.",
      connector_detail:
        "Direct System Interface (API): Canada Revenue Agency Income Verification Connector",
      connected_at: null,
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-fed-cpp-disability",
      ministry:
        "Employment and Social Development Canada (Government of Canada)",
      service_name: "Canada Pension Plan Disability Benefit Coordination",
      jurisdiction: "federal",
      status: "available",
      channels: ["mcp"],
      requires_manual_in_person: false,
      manual_in_person_reason: null,
      description:
        "Checks federal Canada Pension Plan contribution history and disability pension eligibility if an injury causes a severe, prolonged disability.",
      data_scope:
        "Contribution eligibility check only upon explicit citizen approval.",
      connector_detail:
        "Model Context Protocol (MCP): esdc-cpp-coordination-mcp (Ready to Connect)",
      connected_at: null,
      can_toggle: true,
      in_person_location: null,
    },
    {
      id: "svc-fed-sin-inperson",
      ministry: "Service Canada (Government of Canada)",
      service_name:
        "Social Insurance Number & Original Identity Verification",
      jurisdiction: "federal",
      status: "manual_only",
      channels: ["manual_in_person"],
      requires_manual_in_person: true,
      manual_in_person_reason:
        "Resolving a Social Insurance Number discrepancy, updating legal name records, or completing biometric identity checks requires an in-person visit to a Service Canada Centre with original government documents.",
      description:
        "In-person federal identity counter for Social Insurance Number updates and primary document verification.",
      data_scope:
        "No automatic electronic sharing; original primary identification must be presented in person.",
      connector_detail:
        "Manual / In-Person Service Only (Service Canada Centre)",
      connected_at: null,
      can_toggle: false,
      in_person_location:
        "Edmonton Service Canada Centre (Canada Place, 9700 Jasper Ave)",
    },
  ],
  data_minimization: {
    shared: [
      "Injury date, job-site location, and affected areas shared with the Workers' Compensation Board of Alberta and the Edmonton Occupational Injury Service clinic",
      "Verified net bi-weekly paystub figure and masked direct deposit routing shared only with the Workers' Compensation Board of Alberta payment team",
      "Supervisor contact and incident date shared for the 72-hour employer reporting prompt",
    ],
    withheld: [
      "Full bank account digits and tax return history are never shared with your employer or clinic",
      "Unrelated past medical history outside this workplace injury is withheld",
      "No personal details are sent to Service Canada unless you explicitly approve electronic sharing or print and mail the paper form yourself",
    ],
  },
  qr_express_pass: {
    enabled: true,
    pass_code: "AB-OIS-2026-4189",
    clinic_name: "Select an Edmonton Occupational Injury Service clinic to confirm time",
    registry_checklist: [
      "Photo identification (Alberta driver's licence or identification card)",
      "Emergency Department discharge slip",
      "Show this QR Reception Pass at the front desk for direct billing to the Workers' Compensation Board of Alberta",
    ],
  },
  audit_receipts: [
    {
      id: "rcpt-intake-001",
      timestamp: "2026-12-09T19:52:00Z",
      agency: "Alberta Direct Intake Verification",
      action:
        "Captured single injury summary from voice note, discharge slip, and paystub",
      reference_id: "AD-INTAKE-2026-8841",
      status: "verified",
      data_shared:
        "Stored locally in your verified profile only; nothing sent to external ministries yet.",
    },
  ],
  honest_boundaries: [
    "In-person clinical exam required: An Edmonton Occupational Injury Service clinician must examine your injury in person before issuing the 48-hour Physician First Report (Form C050). Alberta Direct books the slot and prepares your QR Reception Pass.",
    "Federal jurisdiction boundary: Backup Employment Insurance Sickness Benefits are administered by Service Canada, not the Province of Alberta. You always have the choice to print and mail a pre-populated paper form instead of sending data electronically.",
  ],
  real_vs_mocked: [
    {
      capability: "Policy grounding, step planning, and plain-language advice",
      status: "real",
      detail:
        "Powered by Google Agent Development Kit workflow and live web search against official provincial and federal sites in Live Mode.",
    },
    {
      capability: "Consent approval guardrails and audit receipts",
      status: "real",
      detail:
        "Enforced by backend consent checks and tool confirmation callbacks before any submission runs.",
    },
    {
      capability: "Connected Assistant interactive workflow view",
      status: "real",
      detail:
        "Served live by the bundled Model Context Protocol App plugin synced to the backend state.",
    },
    {
      capability:
        "Ministry claim, direct deposit, clinic booking, and federal bridge endpoints",
      status: "mocked",
      detail:
        "Simulated idempotent FastAPI endpoints with realistic reference numbers and OpenAPI schemas.",
    },
  ],
  path_to_real:
    "Connect the 5 mocked OpenAPI endpoints to production Workers' Compensation Board of Alberta eServices, Alberta Health Services Occupational Injury Service clinic scheduling, and Service Canada My Service Canada Account connectors using verified Alberta.ca Account identity tokens and explicit citizen consent scopes.",
};

// Keep primary active case steps synchronized with root steps on clone
export function cloneInitialDemoState(): WorkflowState {
  const cloned: WorkflowState = JSON.parse(JSON.stringify(INITIAL_DEMO_STATE));
  if (cloned.active_cases.length > 0 && cloned.active_cases[0].steps.length === 0) {
    cloned.active_cases[0].steps = JSON.parse(JSON.stringify(cloned.steps));
  }
  return cloned;
}

export function syncPrimaryCase(state: WorkflowState): WorkflowState {
  const completedCount = state.steps.filter(
    (s) => s.status === "completed" || s.status === "paper_mail_selected"
  ).length;
  const activeCases = state.active_cases.map((c) => {
    if (c.id !== state.active_case_id) return c;
    let derivedStatus = c.status;
    if (state.plan_status === "revoked") {
      derivedStatus = "revoked";
    } else if (state.pending_consent.required) {
      derivedStatus = "awaiting_approval";
    } else if (completedCount >= state.steps.length) {
      derivedStatus = "completed";
    } else if (
      state.steps.some(
        (s) => s.execution_mode === "manual_in_person" && s.appointment !== null
      )
    ) {
      derivedStatus = "in_person_ready";
    } else if (completedCount > 0) {
      derivedStatus = "in_progress";
    }
    return {
      ...c,
      status: derivedStatus,
      acting_as: state.acting_as,
      updated_at: new Date().toISOString(),
      steps: JSON.parse(JSON.stringify(state.steps)),
      pending_consent: JSON.parse(JSON.stringify(state.pending_consent)),
      qr_express_pass: JSON.parse(JSON.stringify(state.qr_express_pass)),
      audit_receipts: JSON.parse(JSON.stringify(state.audit_receipts)),
    };
  });

  return {
    ...state,
    active_cases: activeCases,
    metrics: {
      ...state.metrics,
      steps_completed: completedCount,
      steps_total: state.steps.length,
    },
  };
}

export function applyDemoChatTurn(
  prev: WorkflowState,
  userText: string,
  forceStage?: "research" | "plan_review" | "chat"
): { nextState: WorkflowState; openSplit: boolean } {
  const now = new Date().toISOString();
  const normalized = userText.toLowerCase();
  const asksForPlan =
    forceStage === "plan_review" ||
    normalized.includes("build") ||
    normalized.includes("plan") ||
    normalized.includes("start") ||
    normalized.includes("review");
  const asksFollowUp =
    forceStage === "chat" ||
    normalized.includes("leave") ||
    normalized.includes("job") ||
    normalized.includes("pay") ||
    normalized.includes("cost") ||
    normalized.includes("out of pocket");

  const replies = prev.demo_chat_replies || [];
  let chosen = replies[0];
  let openSplit = false;

  if (asksForPlan && replies[1]) {
    chosen = replies[1];
    openSplit = true;
  } else if (asksFollowUp && !asksForPlan && replies[2]) {
    chosen = replies[2];
    openSplit = prev.plan_status === "plan_review" || prev.plan_status === "approved";
  } else if (replies[0]) {
    chosen = replies[0];
    openSplit = false;
  }

  const userMsg = {
    id: `msg-user-${Date.now()}`,
    role: "user" as const,
    timestamp: now,
    content: userText,
  };

  const preset: CommunicationPreset =
    prev.communication_profile?.preset || "standard_41";
  const handsFree = Boolean(prev.communication_profile?.hands_free_mode);
  const mentionsHand =
    normalized.includes("hand") ||
    normalized.includes("wrist") ||
    normalized.includes("finger") ||
    normalized.includes("can't type") ||
    normalized.includes("cannot type");

  let adaptedContent = chosen.content;
  if (preset === "young_adult_18") {
    if (chosen.response_type === "research") {
      adaptedContent =
        "You did the right thing speaking up - getting hurt at work is covered in Alberta even if this is your first job. Here is what happens next in plain steps: (1) File your Workers' Compensation Board of Alberta injury report so your claim is official; (2) Your boss must send their report within 72 hours; (3) Once approved, 90% of your take-home pay keeps coming in while you heal; (4) Book a free physiotherapy assessment in Edmonton (no out-of-pocket cost). Want me to put this into a step-by-step plan you can check before anything is sent?";
    } else if (chosen.response_type === "plan_review") {
      adaptedContent =
        "I built your 5-step plan on the right. Nothing gets sent until you say yes. Check your masked details once, pick an Edmonton clinic slot that works for you, and approve when ready.";
    }
  } else if (preset === "older_adult_60") {
    if (chosen.response_type === "research") {
      adaptedContent =
        "Take your time - we can handle this step by step, and you can also use printable paper forms or in-person clinic support at any stage. Under Alberta workplace injury rules: (1) Filing your Worker Report of Injury opens official protection for your medical care and 90% net wage replacement; (2) Your employer must submit their report within 72 hours; (3) Your job is protected under Alberta Employment Standards while you recover; (4) You can book an in-person Edmonton clinic assessment or mail a pre-filled paper form to Service Canada if you prefer not to share data online. Would you like me to prepare your reviewable plan now?";
    } else if (chosen.response_type === "plan_review") {
      adaptedContent =
        "Your 5-step recovery and income support plan is ready on the right for an unhurried review. Every agency and personal detail is listed clearly, and nothing will be submitted until you explicitly approve. You may also choose the printable paper form for Service Canada or book your Edmonton clinic appointment first.";
    }
  }

  if (mentionsHand || handsFree) {
    adaptedContent +=
      " Since you are using hands-free support, you do not need to type - keep speaking or upload a quick photo of your discharge slip and I will read the details for you.";
  }

  const assistantMsg = {
    id: `msg-asst-${Date.now() + 1}`,
    role: "assistant" as const,
    response_type: chosen.response_type,
    timestamp: now,
    content: adaptedContent,
    citations: chosen.citations,
    offer_plan_build: chosen.offer_plan_build,
  };

  const nextState: WorkflowState = {
    ...prev,
    plan_status: openSplit
      ? prev.plan_status === "approved"
        ? "approved"
        : "plan_review"
      : prev.plan_status === "idle"
      ? "research"
      : prev.plan_status,
    thoughts: [...chosen.thoughts, ...prev.thoughts].slice(0, 6),
    messages: [...prev.messages, userMsg, assistantMsg],
  };

  return { nextState: syncPrimaryCase(nextState), openSplit };
}

export function applyDemoConsentApproval(
  prev: WorkflowState,
  decision: "approve" | "revoke"
): WorkflowState {
  const now = new Date().toISOString();
  if (decision === "revoke") {
    const nextSteps = prev.steps.map((s) =>
      s.status === "awaiting_approval" ? { ...s, status: "revoked" } : s
    );
    const next: WorkflowState = {
      ...prev,
      plan_status: "revoked",
      steps: nextSteps,
      pending_consent: {
        ...prev.pending_consent,
        required: false,
      },
      audit_receipts: [
        {
          id: `rcpt-revoke-${Date.now()}`,
          timestamp: now,
          agency: "Alberta Direct Citizen Consent Gate",
          action: "Approval paused and revoked by citizen before transmission",
          reference_id: "AD-REVOKED-2026",
          status: "revoked",
          data_shared: "Zero personal details were transmitted.",
        },
        ...prev.audit_receipts,
      ],
      messages: [
        ...prev.messages,
        {
          id: `msg-revoke-${Date.now()}`,
          role: "assistant",
          response_type: "chat",
          timestamp: now,
          content:
            "Your approval has been revoked and nothing was sent to any provincial ministry or federal department. You can review the steps again, print a paper form, or reset whenever you are ready.",
        },
      ],
    };
    return syncPrimaryCase(next);
  }

  // Topological Wave 1 -> Wave 2 execution
  const emitted: Record<string, string> = {
    ...prev.emitted_artifacts,
    wcb_claim_number: "WCB-AB-2026-749201",
    employer_notice_id: "EMP-C040-2026-318",
    payout_schedule_id: "PAY-90NET-2026-441",
  };

  const newReceipts = [
    {
      id: "rcpt-wcb-c060",
      timestamp: now,
      agency: "Workers' Compensation Board of Alberta",
      action:
        "Submitted Worker Report of Injury (Form C060) - Wave 1 claim opened",
      reference_id: emitted.wcb_claim_number,
      status: "completed",
      data_shared:
        "Single injury summary, employer name, and masked Alberta Health Care Insurance Plan number.",
    },
    {
      id: "rcpt-wcb-c040",
      timestamp: now,
      agency: "Workers' Compensation Board of Alberta & Northstar Structural Steel Ltd.",
      action: "Sent structured 72-hour Employer Report of Injury (Form C040) prompt",
      reference_id: emitted.employer_notice_id,
      status: "completed",
      data_shared: "Injury date, Edmonton job-site location, and supervisor contact.",
    },
    {
      id: "rcpt-wcb-income",
      timestamp: now,
      agency: "Workers' Compensation Board of Alberta",
      action:
        "Activated 90% net wage replacement direct deposit (estimated $2,140 bi-weekly) - Wave 2 hydrated with claim number",
      reference_id: emitted.payout_schedule_id,
      status: "completed",
      data_shared: "Verified net earnings figure and masked direct deposit routing.",
    },
  ];

  const federalPaperChosen = prev.steps.some(
    (s) => s.id === "step_federal_ei_bridge" && s.paper_form?.chosen_paper_mail
  );

  if (!federalPaperChosen) {
    emitted["ei_bridge_ref"] = "SC-EI-BRIDGE-2026-908";
    newReceipts.push({
      id: "rcpt-federal-ei",
      timestamp: now,
      agency: "Service Canada (Federal Employment Insurance Sickness Benefits)",
      action: "Registered backup Employment Insurance Sickness Benefits bridge notice",
      reference_id: "SC-EI-BRIDGE-2026-908",
      status: "completed",
      data_shared:
        "Provincial claim reference number and verified net earnings summary.",
    });
  }

  const nextSteps = prev.steps.map((step) => {
    if (step.id === "step_wcb_worker_report") {
      return { ...step, status: "completed", receipt_id: "rcpt-wcb-c060" };
    }
    if (step.id === "step_wcb_employer_notice") {
      return { ...step, status: "completed", receipt_id: "rcpt-wcb-c040" };
    }
    if (step.id === "step_wcb_income_replacement") {
      return { ...step, status: "completed", receipt_id: "rcpt-wcb-income" };
    }
    if (step.id === "step_ois_clinic_appointment") {
      return {
        ...step,
        status: step.appointment ? "completed" : "action_required",
      };
    }
    if (step.id === "step_federal_ei_bridge") {
      if (step.paper_form?.chosen_paper_mail) {
        return { ...step, status: "paper_mail_selected" };
      }
      return { ...step, status: "completed", receipt_id: "rcpt-federal-ei" };
    }
    return step;
  });

  const next: WorkflowState = {
    ...prev,
    plan_status: "approved",
    emitted_artifacts: emitted,
    steps: nextSteps,
    pending_consent: {
      ...prev.pending_consent,
      required: false,
    },
    audit_receipts: [...newReceipts, ...prev.audit_receipts],
    messages: [
      ...prev.messages,
      {
        id: `msg-approved-${Date.now()}`,
        role: "assistant",
        response_type: "execution",
        timestamp: now,
        content:
          "Wave 1 and Wave 2 automated filings are complete. Your Workers' Compensation Board of Alberta claim number is WCB-AB-2026-749201, the 72-hour employer notice prompt has been sent to Northstar Structural Steel Ltd., and your 90% net wage replacement direct deposit (estimated $2,140 bi-weekly) is queued. Next, book your in-person Edmonton Occupational Injury Service clinic appointment so your clinician can submit the 48-hour Physician First Report (Form C050).",
      },
    ],
  };

  return syncPrimaryCase(next);
}

export function applyDemoAppointmentBooking(
  prev: WorkflowState,
  stepId: string,
  slot: AppointmentOption,
  appointmentType: "in_person" | "specialist_call"
): WorkflowState {
  const now = new Date().toISOString();
  const confirmationNumber = `OIS-EDM-${Math.floor(100000 + Math.random() * 899999)}`;
  const booked: BookedAppointment = {
    id: `appt-${Date.now()}`,
    step_id: stepId,
    appointment_type: appointmentType,
    clinic_name: slot.clinic_name,
    address: slot.address,
    date: slot.date,
    time: slot.time,
    provider: slot.provider,
    confirmation_number: confirmationNumber,
    booked_at: now,
  };

  const nextSteps = prev.steps.map((s) =>
    s.id === stepId
      ? {
          ...s,
          appointment: booked,
          status: "completed",
          receipt_id: `rcpt-appt-${confirmationNumber}`,
        }
      : s
  );

  const next: WorkflowState = {
    ...prev,
    emitted_artifacts: {
      ...prev.emitted_artifacts,
      ois_appointment_id: confirmationNumber,
    },
    steps: nextSteps,
    appointments: [booked, ...prev.appointments.filter((a) => a.step_id !== stepId)],
    qr_express_pass: {
      ...prev.qr_express_pass,
      enabled: true,
      clinic_name: `${slot.clinic_name} (${slot.date} at ${slot.time})`,
      appointment_time: `${slot.date}, ${slot.time}`,
      confirmation_number: confirmationNumber,
    },
    audit_receipts: [
      {
        id: `rcpt-appt-${confirmationNumber}`,
        timestamp: now,
        agency: slot.clinic_name,
        action: `Confirmed ${
          appointmentType === "in_person" ? "in-person" : "specialist phone/video"
        } assessment for ${slot.date} at ${slot.time}`,
        reference_id: confirmationNumber,
        status: "completed",
        data_shared:
          "Name, masked Alberta Health Care Insurance Plan number, and injury summary for direct clinic billing.",
      },
      ...prev.audit_receipts,
    ],
  };

  return syncPrimaryCase(next);
}

export function applyDemoPaperFormMail(
  prev: WorkflowState,
  stepId: string
): WorkflowState {
  const now = new Date().toISOString();
  const nextSteps = prev.steps.map((s) => {
    if (s.id !== stepId || !s.paper_form) return s;
    return {
      ...s,
      status: "paper_mail_selected",
      paper_form: {
        ...s.paper_form,
        chosen_paper_mail: true,
      },
    };
  });

  const next: WorkflowState = {
    ...prev,
    steps: nextSteps,
    audit_receipts: [
      {
        id: `rcpt-paper-${Date.now()}`,
        timestamp: now,
        agency: "Service Canada (Paper Mail Option Selected)",
        action:
          "Citizen selected pre-populated printable paper form (SC-INS-5140-BRIDGE) to mail directly; electronic sharing disabled",
        reference_id: "PAPER-SC-INS-5140",
        status: "paper_mail_selected",
        data_shared:
          "Zero electronic data transmitted to the Government of Canada.",
      },
      ...prev.audit_receipts,
    ],
  };

  return syncPrimaryCase(next);
}

export function applyDemoConflictResolve(
  prev: WorkflowState,
  conflictId: string,
  selectedValue: string
): WorkflowState {
  const now = new Date().toISOString();
  const nextConflicts = prev.conflicts.map((c) =>
    c.id === conflictId
      ? { ...c, resolved: true, selected_value: selectedValue }
      : c
  );
  const next: WorkflowState = {
    ...prev,
    conflicts: nextConflicts,
    audit_receipts: [
      {
        id: `rcpt-conflict-${Date.now()}`,
        timestamp: now,
        agency: "Alberta Direct Profile Sync",
        action: `Resolved employer payroll record conflict: ${selectedValue}`,
        reference_id: "SYNC-EMP-2026-01",
        status: "completed",
        data_shared: "Confirmed employer name synced across linked injury forms.",
      },
      ...prev.audit_receipts,
    ],
  };
  return syncPrimaryCase(next);
}

export function applyDemoCommunicationProfile(
  prev: WorkflowState,
  preset: CommunicationPreset,
  handsFreeMode?: boolean
): WorkflowState {
  const now = new Date().toISOString();
  const base = COMMUNICATION_PRESETS[preset] || COMMUNICATION_PRESETS.standard_41;
  const nextHandsFree =
    typeof handsFreeMode === "boolean"
      ? handsFreeMode
      : Boolean(prev.communication_profile?.hands_free_mode);
  const nextProfile: CommunicationProfile = {
    ...base,
    hands_free_mode: nextHandsFree,
  };

  const next: WorkflowState = {
    ...prev,
    persona: {
      ...prev.persona,
      age: base.age,
    },
    communication_profile: nextProfile,
    audit_receipts: [
      {
        id: `rcpt-comm-${Date.now()}`,
        timestamp: now,
        agency: "Alberta Direct Accessibility & Language Preferences",
        action: `Adapted communication style to ${base.label}${
          nextHandsFree ? " with Hands-Free Voice Mode enabled" : ""
        }`,
        reference_id: `PREF-${String(Date.now()).slice(-6)}`,
        status: "verified",
        data_shared:
          "Stored only in your session preferences to tailor assistant explanations.",
      },
      ...prev.audit_receipts,
    ],
  };

  return syncPrimaryCase(next);
}

export function applyDemoRevokeDelegateAccess(
  prev: WorkflowState
): WorkflowState {
  const now = new Date().toISOString();
  const existing = prev.delegate_access || INITIAL_DEMO_STATE.delegate_access!;
  const next: WorkflowState = {
    ...prev,
    acting_as:
      prev.acting_as === existing.delegate_id ? "self" : prev.acting_as,
    delegate_access: {
      ...existing,
      status: "revoked",
      revoked_at: now,
    },
    audit_receipts: [
      {
        id: `rcpt-delegate-revoke-${Date.now()}`,
        timestamp: now,
        agency: "Alberta Direct Account Access Control",
        action: `Revoked family delegate access for ${existing.delegate_name} (${existing.relationship}) on Case ${existing.scope_case_number}`,
        reference_id: "DEL-REVOKED-2026",
        status: "revoked",
        data_shared:
          "Delegate permissions removed immediately; only Dev Patel can view or act on this case.",
      },
      ...prev.audit_receipts,
    ],
  };
  return syncPrimaryCase(next);
}

export function applyDemoToggleServiceConnection(
  prev: WorkflowState,
  serviceId: string,
  action: "connect" | "disconnect"
): WorkflowState {
  const now = new Date().toISOString();
  const currentServices =
    prev.connected_services || INITIAL_DEMO_STATE.connected_services || [];
  let changedServiceName = "";
  let changedMinistry = "";
  let changedScope = "";

  const nextServices = currentServices.map((svc) => {
    if (svc.id !== serviceId || !svc.can_toggle || svc.status === "manual_only") {
      return svc;
    }
    changedServiceName = svc.service_name;
    changedMinistry = svc.ministry;
    changedScope = svc.data_scope;
    return {
      ...svc,
      status: action === "connect" ? ("connected" as const) : ("available" as const),
      connected_at: action === "connect" ? now : null,
    };
  });

  if (!changedServiceName) return prev;

  const next: WorkflowState = {
    ...prev,
    connected_services: nextServices,
    audit_receipts: [
      {
        id: `rcpt-svc-${Date.now()}`,
        timestamp: now,
        agency: changedMinistry,
        action:
          action === "connect"
            ? `Connected account to ${changedMinistry} - ${changedServiceName}`
            : `Disconnected account from ${changedMinistry} - ${changedServiceName}`,
        reference_id: `SVC-${Math.floor(100000 + Math.random() * 900000)}`,
        status: action === "connect" ? "connected" : "revoked",
        data_shared:
          action === "connect"
            ? `Authorized scope: ${changedScope}`
            : "Connection revoked immediately; no further data will be shared with this service.",
      },
      ...prev.audit_receipts,
    ],
  };
  return syncPrimaryCase(next);
}

export const UI_COPY = {
  en: {
    alphaDisclaimer:
      "Alpha prototype using fictional personas and public Alberta program rules for demonstration.",
    serviceTitle: "Workplace Injury Support",
    navHome: "Home",
    navCases: "Active Cases",
    navServices: "Connected Services",
    navConflicts: "My Data & Conflicts",
    callHelp: "Call 310-0000",
    receipts: "Receipts",
    resetDemo: "Reset",
    demoMode: "Demo",
    liveMode: "Live",
    verifiedAccount: "Alberta.ca Account Verified",
    actingFor: "Acting for:",
    buildPlan: "Build My Plan",
    reviewAndStart: "Review & Start",
    collapseChat: "Collapse to Chat View",
    chatPlaceholder:
      "Ask what needs to be done, upload a discharge slip, or say 'build my plan'...",
    send: "Send",
    preset1: "What needs to be done first for my Edmonton workplace injury?",
    preset2: "Build my step-by-step injury claim and income support plan",
  },
  fr: {
    alphaDisclaimer:
      "Prototype Alpha utilisant des profils fictifs et les regles publiques de l'Alberta a titre de demonstration.",
    serviceTitle: "Soutien apres blessure au travail",
    navHome: "Accueil",
    navCases: "Dossiers actifs",
    navServices: "Services connectes",
    navConflicts: "Mes donnees et conflits",
    callHelp: "Appeler 310-0000",
    receipts: "Recus",
    resetDemo: "Reinitialiser",
    demoMode: "Demo",
    liveMode: "Direct",
    verifiedAccount: "Compte Alberta.ca verifie",
    actingFor: "Agissant pour :",
    buildPlan: "Creer mon plan",
    reviewAndStart: "Examiner et demarrer",
    collapseChat: "Revenir a la vue clavardage",
    chatPlaceholder:
      "Demandez quoi faire en premier, joignez un document ou demandez votre plan...",
    send: "Envoyer",
    preset1: "Que dois-je faire en premier apres ma blessure au travail a Edmonton ?",
    preset2: "Creez mon plan etape par etape pour ma reclamation et mon revenu",
  },
} as const;
