export type AppMode = "fixture" | "live";
export type ActiveView = "home" | "active_cases" | "services" | "conflicts";
export type LanguageCode = "en" | "fr";
export type ThemeMode = "light" | "dark";
export type VerificationStatus = "idle" | "streaming" | "complete" | "error";
export type CommunicationPreset =
  | "young_adult_18"
  | "standard_41"
  | "older_adult_60";

export interface CommunicationProfile {
  preset: CommunicationPreset;
  age: number;
  label: string;
  short_label: string;
  audience_summary: string;
  tone_guidance: string;
  hands_free_mode: boolean;
}

export interface Citation {
  label: string;
  url: string;
}

export interface PersonaOption {
  id: string;
  label: string;
  relationship: string;
  city: string;
}

export interface VerifiedField {
  key: string;
  label: string;
  masked_value: string;
  verified: boolean;
  shared_with: string[];
}

export interface EmergencyDepartmentVisit {
  id: string;
  visit_id: string;
  facility: string;
  arrived_at: string;
  discharged_at: string;
  arrived_label: string;
  discharged_label: string;
  attending_physician: string;
  triage_level: string;
  clinical_summary: string;
  report_image_url: string;
  report_title: string;
}

export interface DelegateAccess {
  delegate_id: string;
  delegate_name: string;
  relationship: string;
  scope_case_id: string;
  scope_case_number: string;
  scope_title: string;
  scope_description: string;
  granted_at: string;
  status: "active" | "revoked";
  revoked_at: string | null;
}

export interface CitizenProfile {
  source: string;
  narrative_summary: string;
  verified_fields: VerifiedField[];
  er_visits?: EmergencyDepartmentVisit[];
}

export interface ProactiveNextStep {
  visible: boolean;
  badge: string;
  title: string;
  summary: string;
  cta_label: string;
  estimated_time: string;
}

export interface WorkflowMetrics {
  forms_eliminated: number;
  statutory_clocks_tracked: number;
  estimated_biweekly_benefit: string;
  target_first_payment_days: number;
  steps_completed: number;
  steps_total: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  response_type?: "research" | "plan_review" | "execution" | "chat";
  timestamp: string;
  content: string;
  citations?: Citation[];
  offer_plan_build?: boolean;
  uploaded_file_name?: string;
}

export interface DemoChatReply {
  turn: number;
  trigger_hint: "research" | "plan_review" | "chat";
  response_type: "research" | "plan_review" | "execution" | "chat";
  offer_plan_build: boolean;
  content: string;
  citations: Citation[];
  thoughts: string[];
}

export interface AppointmentOption {
  id: string;
  clinic_name: string;
  address: string;
  date: string;
  time: string;
  provider: string;
}

export interface BookedAppointment {
  id: string;
  step_id: string;
  appointment_type: "in_person" | "specialist_call";
  clinic_name: string;
  address: string;
  date: string;
  time: string;
  provider: string;
  confirmation_number: string;
  booked_at: string;
}

export interface PaperFormField {
  label: string;
  value: string;
}

export interface PaperFormMeta {
  form_code: string;
  form_title: string;
  recipient_agency: string;
  mailing_address: string;
  prefilled_fields: PaperFormField[];
  enclosures: string[];
  instructions: string;
  chosen_paper_mail?: boolean;
}

export interface WorkflowStep {
  id: string;
  wave: number;
  depends_on: string[];
  agency: string;
  jurisdiction: string;
  action: string;
  execution_mode: "auto_api" | "hitl_consent" | "manual_in_person" | "professional_review";
  assigned_actor: string;
  required_inputs: string[];
  emitted_artifacts: string[];
  status: string;
  shares_data_externally: boolean;
  paper_form: PaperFormMeta | null;
  requires_human_interaction: boolean;
  appointment_options: AppointmentOption[];
  appointment: BookedAppointment | null;
  boundary_reason: string | null;
  policy_citation: string;
  receipt_id: string | null;
}

export interface PendingConsent {
  required: boolean;
  tool_name: string;
  plain_language_summary: string;
  masked_pii: string[];
}

export interface QrExpressPass {
  enabled: boolean;
  pass_code: string;
  clinic_name: string;
  registry_checklist: string[];
  appointment_time?: string;
  confirmation_number?: string;
}

export interface AuditReceipt {
  id: string;
  timestamp: string;
  agency: string;
  action: string;
  reference_id: string;
  status: string;
  data_shared: string;
}

export interface ActiveCase {
  id: string;
  case_number: string;
  title: string;
  summary: string;
  status: string;
  updated_at: string;
  acting_as: string;
  steps: WorkflowStep[];
  pending_consent: PendingConsent;
  qr_express_pass: QrExpressPass;
  audit_receipts: AuditReceipt[];
}

export interface ConflictOption {
  value: string;
  source: string;
}

export interface DataConflict {
  id: string;
  field_label: string;
  options: ConflictOption[];
  affected_services: string[];
  resolved: boolean;
  selected_value: string | null;
}

export interface DataMinimization {
  shared: string[];
  withheld: string[];
}

export interface RealVsMockedEntry {
  capability: string;
  status: "real" | "mocked";
  detail: string;
}

export type ServiceJurisdiction = "provincial" | "federal";
export type ServiceConnectionStatus = "connected" | "available" | "manual_only";
export type ServiceChannel = "api" | "mcp" | "manual_in_person";

export interface ConnectedService {
  id: string;
  ministry: string;
  service_name: string;
  jurisdiction: ServiceJurisdiction;
  status: ServiceConnectionStatus;
  channels: ServiceChannel[];
  requires_manual_in_person: boolean;
  manual_in_person_reason: string | null;
  description: string;
  data_scope: string;
  connector_detail: string;
  connected_at: string | null;
  can_toggle: boolean;
  in_person_location?: string | null;
}

export interface DetailItem {
  id: string;
  title: string;
  description: string;
  requires_human_interaction: boolean;
  appointment_options: AppointmentOption[];
  appointment: BookedAppointment | null;
}

export interface WorkflowState {
  session_id: string;
  plan_status: "idle" | "research" | "plan_review" | "approved" | "executing" | "completed" | "revoked";
  persona: {
    id: string;
    name: string;
    age: number;
    city: string;
    occupation: string;
    employer: string;
    verified_account: boolean;
    preferred_language: string;
  };
  acting_as: string;
  personas: PersonaOption[];
  delegate_access?: DelegateAccess;
  communication_profile?: CommunicationProfile;
  citizen_profile: CitizenProfile;
  emitted_artifacts: Record<string, string>;
  proactive_next_step: ProactiveNextStep;
  metrics: WorkflowMetrics;
  thoughts: string[];
  messages: ChatMessage[];
  demo_chat_replies?: DemoChatReply[];
  detail_view?: {
    kind: string;
    title: string;
    summary: string;
    items: DetailItem[];
  };
  active_case_id: string;
  active_cases: ActiveCase[];
  steps: WorkflowStep[];
  appointments: BookedAppointment[];
  pending_consent: PendingConsent;
  conflicts: DataConflict[];
  connected_services?: ConnectedService[];
  data_minimization: DataMinimization;
  qr_express_pass: QrExpressPass;
  audit_receipts: AuditReceipt[];
  open_data_snapshot?: {
    enabled: boolean;
    note: string;
  };
  honest_boundaries: string[];
  real_vs_mocked: RealVsMockedEntry[];
  path_to_real: string;
}

export interface HealthStatus {
  status: string;
  live_ready: boolean;
  adk_reachable: boolean;
  agent_status: string;
  provider?: string;
  model_id?: string;
}
