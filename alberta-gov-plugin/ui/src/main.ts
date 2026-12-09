import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";
import "./styles.css";

interface VerifiedField {
  key?: string;
  label?: string;
  masked_value?: string;
  verified?: boolean;
  shared_with?: string[];
}

interface AppointmentInfo {
  id?: string;
  clinic_name?: string;
  address?: string;
  date?: string;
  time?: string;
  provider?: string;
  confirmation_code?: string;
}

interface PaperFormInfo {
  form_code?: string;
  form_title?: string;
  recipient_agency?: string;
  chosen_paper_mail?: boolean;
}

interface WorkflowStep {
  id?: string;
  wave?: number;
  depends_on?: string[];
  agency?: string;
  jurisdiction?: string;
  action?: string;
  execution_mode?: string;
  assigned_actor?: string;
  required_inputs?: string[];
  emitted_artifacts?: string[];
  status?: string;
  shares_data_externally?: boolean;
  paper_form?: PaperFormInfo | null;
  requires_human_interaction?: boolean;
  appointment_options?: AppointmentInfo[];
  appointment?: AppointmentInfo | null;
  boundary_reason?: string | null;
  policy_citation?: string | null;
  receipt_id?: string | null;
}

interface AuditReceipt {
  id?: string;
  timestamp?: string;
  agency?: string;
  action?: string;
  reference_id?: string;
  status?: string;
  data_shared?: string;
}

interface ConflictItem {
  id?: string;
  field_label?: string;
  resolved?: boolean;
  selected_value?: string | null;
}

interface WorkflowState {
  session_id?: string;
  plan_status?: string;
  error?: string;
  notice?: string;
  persona?: {
    name?: string;
    city?: string;
    occupation?: string;
  };
  citizen_profile?: {
    source?: string;
    narrative_summary?: string;
    verified_fields?: VerifiedField[];
  };
  emitted_artifacts?: Record<string, unknown>;
  metrics?: Record<string, unknown>;
  thoughts?: string[];
  steps?: WorkflowStep[];
  pending_consent?: {
    required?: boolean;
    tool_name?: string;
    plain_language_summary?: string;
    masked_pii?: string[];
  };
  qr_express_pass?: {
    enabled?: boolean;
    pass_code?: string;
    clinic_name?: string;
    registry_checklist?: string[];
  };
  conflicts?: ConflictItem[];
  audit_receipts?: AuditReceipt[];
}

const ALBERTA_SHIELD_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 42" width="30" height="35" fill="none" role="img" aria-label="Alberta Provincial Shield">
  <path d="M2 2H34V22C34 31.5 26 37.5 18 40C10 37.5 2 31.5 2 22V2Z" fill="#FFFFFF" stroke="#003a54" stroke-width="2" />
  <rect x="3" y="3" width="30" height="10" fill="#FFFFFF" />
  <rect x="15.5" y="3" width="5" height="10" fill="#EC040B" />
  <rect x="3" y="6.5" width="30" height="3.5" fill="#EC040B" />
  <path d="M3 13H33V20H3V13Z" fill="#006DCC" />
  <path d="M3 20L10 14L16 19L22 14L28 18.5L33 15.5V22H3V20Z" fill="#FFFFFF" />
  <path d="M3 22C10 20.5 24 20.5 33 22V26H3V22Z" fill="#006F4C" />
  <path d="M3 26H33V28C33 33 26 37 18 39C10 37 3 33 3 28V26Z" fill="#F9CE2D" />
</svg>
`;

let currentState: WorkflowState | null = null;
let busyMessage = "";
let actionError = "";

const app = new App({ name: "Alberta Direct", version: "1.0.0" }, {});

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatToken(token: string): string {
  return token.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatStatusLabel(status?: string): string {
  const s = (status || "pending").toLowerCase();
  const labels: Record<string, string> = {
    completed: "Completed",
    awaiting_approval: "Waiting for your approval",
    pending: "Queued",
    in_progress: "In progress",
    paused_manual: "In-person visit required",
    paused_review: "Specialist review required",
    paper_mail_selected: "Printable paper form selected",
    revoked: "Paused by citizen",
    error: "Needs attention",
  };
  return labels[s] || formatToken(s);
}

function formatModeLabel(mode?: string): string {
  const m = (mode || "").toLowerCase();
  const labels: Record<string, string> = {
    auto_api: "Automated check",
    hitl_consent: "Requires your approval",
    manual_in_person: "In-person visit",
    professional_review: "Specialist review",
  };
  return labels[m] || (m ? formatToken(m) : "Planned step");
}

function stepCardStateClass(step: WorkflowStep): string {
  const status = (step.status || "").toLowerCase();
  const mode = (step.execution_mode || "").toLowerCase();
  if (status === "completed") {
    return "state-complete";
  }
  if (mode === "manual_in_person" || mode === "professional_review" || status === "paused_manual" || status === "paused_review") {
    return "state-boundary";
  }
  if (status === "awaiting_approval" || mode === "hitl_consent") {
    return "state-consent";
  }
  if (mode === "auto_api") {
    return "state-complete";
  }
  return "state-pending";
}

function statusBadgeClass(step: WorkflowStep): string {
  const cls = stepCardStateClass(step);
  if (cls === "state-complete") return "ab-badge ab-badge-complete";
  if (cls === "state-consent") return "ab-badge ab-badge-consent";
  if (cls === "state-boundary") return "ab-badge ab-badge-boundary";
  return "ab-badge";
}

function extractCitation(citation: string): { label: string; url: string | null } {
  const match = citation.match(/https?:\/\/\S+/);
  if (!match) {
    return { label: citation, url: null };
  }
  const url = match[0].replace(/[),.;]+$/, "");
  const label = citation.replace(match[0], "").replace(/[\s,-]+$/, "").trim() || url;
  return { label, url };
}

function extractStructuredState(result: unknown): WorkflowState | null {
  if (!result || typeof result !== "object") return null;
  const r = result as Record<string, unknown>;
  if (r.structuredContent && typeof r.structuredContent === "object") {
    return r.structuredContent as WorkflowState;
  }
  if ("steps" in r || "plan_status" in r) {
    return r as WorkflowState;
  }
  return null;
}

function renderMetrics(metrics?: Record<string, unknown>, steps: WorkflowStep[] = []): string {
  const cards: Array<{ value: string; label: string }> = [];
  const completedCount = steps.filter((s) => s.status === "completed").length;
  const totalCount = steps.length || Number(metrics?.steps_total || 0);

  cards.push({
    value: `${completedCount}/${totalCount}`,
    label: "Steps completed",
  });

  if (metrics && typeof metrics === "object") {
    if (metrics.estimated_biweekly_benefit !== undefined) {
      cards.push({
        value: String(metrics.estimated_biweekly_benefit),
        label: "Estimated bi-weekly support",
      });
    }
    if (metrics.forms_eliminated !== undefined) {
      cards.push({
        value: String(metrics.forms_eliminated),
        label: "Duplicate forms eliminated",
      });
    }
    if (metrics.target_first_payment_days !== undefined) {
      cards.push({
        value: `${metrics.target_first_payment_days} days`,
        label: "Target first payment",
      });
    }
    if (metrics.statutory_clocks_tracked !== undefined && cards.length < 4) {
      cards.push({
        value: String(metrics.statutory_clocks_tracked),
        label: "Statutory deadlines tracked",
      });
    }
  }

  return `
    <section class="ab-metrics-grid" aria-label="Workflow summary metrics">
      ${cards
        .map(
          (c) => `
          <div class="ab-metric-card">
            <div class="ab-metric-value">${escapeHtml(c.value)}</div>
            <div class="ab-metric-label">${escapeHtml(c.label)}</div>
          </div>
        `
        )
        .join("")}
    </section>
  `;
}

function renderConsentGate(state: WorkflowState): string {
  const pending = state.pending_consent;
  if (!pending || !pending.required) return "";

  const maskedItems = Array.isArray(pending.masked_pii) ? pending.masked_pii : [];
  const disabled = busyMessage ? "disabled" : "";

  return `
    <section class="ab-consent-card" aria-label="Citizen approval required">
      <h2 class="ab-consent-title">
        <span class="ab-pulse-dot" aria-hidden="true"></span>
        Your approval is required before anything is sent
      </h2>
      <p style="margin:0;font-size:14px;">
        ${escapeHtml(pending.plain_language_summary || "Review the masked personal details below before approving.")}
      </p>
      ${
        maskedItems.length > 0
          ? `
            <div>
              <strong style="font-size:13px;color:#334155;">Masked personal details to be shared:</strong>
              <ul class="ab-masked-list">
                ${maskedItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
              </ul>
            </div>
          `
          : ""
      }
      <div class="ab-consent-actions">
        <button type="button" class="ab-btn ab-btn-primary" id="btn-approve" ${disabled}>
          Approve and Submit Plan
        </button>
        <button type="button" class="ab-btn ab-btn-secondary" id="btn-revoke" ${disabled}>
          Pause and Revoke
        </button>
      </div>
    </section>
  `;
}

function renderVerifiedProfile(state: WorkflowState): string {
  const fields = state.citizen_profile?.verified_fields || [];
  const artifacts = state.emitted_artifacts || {};
  const artifactEntries = Object.entries(artifacts).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "");

  if (fields.length === 0 && artifactEntries.length === 0) return "";

  return `
    <details class="ab-details" open>
      <summary>
        <span>Your Verified Profile (Tell It Once)</span>
        <span class="ab-badge">${fields.length} verified fields</span>
      </summary>
      ${
        fields.length > 0
          ? `
            <div class="ab-profile-grid" style="margin-top:10px;">
              ${fields
                .map(
                  (f) => `
                  <div class="ab-profile-item">
                    <div class="ab-profile-label">${escapeHtml(f.label || f.key || "Verified field")}</div>
                    <div class="ab-profile-val">${escapeHtml(f.masked_value || "Verified")}</div>
                    ${
                      Array.isArray(f.shared_with) && f.shared_with.length > 0
                        ? `<div class="ab-profile-shared">Shared with: ${escapeHtml(f.shared_with.join(", "))}</div>`
                        : ""
                    }
                  </div>
                `
                )
                .join("")}
            </div>
          `
          : ""
      }
      ${
        artifactEntries.length > 0
          ? `
            <div class="ab-chip-row" style="margin-top:10px;">
              ${artifactEntries
                .map(
                  ([k, v]) =>
                    `<span class="ab-chip ab-chip-unlock">${escapeHtml(formatToken(k))}: ${escapeHtml(v)}</span>`
                )
                .join("")}
            </div>
          `
          : ""
      }
    </details>
  `;
}

function renderStepsByWave(steps: WorkflowStep[]): string {
  if (!steps.length) {
    return `
      <section class="ab-card ab-empty">
        No workflow steps are loaded yet. Run a citizen workflow or click Refresh State to sync with Alberta Direct.
      </section>
    `;
  }

  const waveMap = new Map<number, WorkflowStep[]>();
  for (const step of steps) {
    const wave = typeof step.wave === "number" && step.wave > 0 ? step.wave : 1;
    const list = waveMap.get(wave) || [];
    list.push(step);
    waveMap.set(wave, list);
  }
  const sortedWaves = Array.from(waveMap.keys()).sort((a, b) => a - b);

  return `
    <section class="ab-card" aria-label="Dependency workflow steps">
      <h2 class="ab-section-heading">Live Dependency Workflow</h2>
      ${sortedWaves
        .map((wave) => {
          const waveSteps = waveMap.get(wave) || [];
          return `
            <div class="ab-wave-group">
              <div class="ab-wave-header">
                <span>Wave ${wave}</span>
                <span class="ab-wave-line"></span>
                <span>${waveSteps.length} ${waveSteps.length === 1 ? "step" : "steps"}</span>
              </div>
              <div class="ab-step-list">
                ${waveSteps.map((step) => renderStepCard(step)).join("")}
              </div>
            </div>
          `;
        })
        .join("")}
    </section>
  `;
}

function renderStepCard(step: WorkflowStep): string {
  const cardCls = stepCardStateClass(step);
  const badgeCls = statusBadgeClass(step);
  const deps = Array.isArray(step.depends_on) ? step.depends_on : [];
  const reqs = Array.isArray(step.required_inputs) ? step.required_inputs : [];
  const unlocks = Array.isArray(step.emitted_artifacts) ? step.emitted_artifacts : [];

  let appointmentBlock = "";
  if (step.appointment && typeof step.appointment === "object") {
    const a = step.appointment;
    appointmentBlock = `
      <div class="ab-appt-box">
        <strong>Booked appointment:</strong>
        ${escapeHtml(a.clinic_name || "Scheduled clinic")}
        ${a.date || a.time ? ` - ${escapeHtml([a.date, a.time].filter(Boolean).join(" at "))}` : ""}
        ${a.address ? `<br /><span>${escapeHtml(a.address)}</span>` : ""}
        ${a.confirmation_code ? `<br /><span>Confirmation: <strong>${escapeHtml(a.confirmation_code)}</strong></span>` : ""}
      </div>
    `;
  } else if (step.requires_human_interaction) {
    const slotCount = Array.isArray(step.appointment_options) ? step.appointment_options.length : 0;
    appointmentBlock = `
      <div class="ab-appt-box">
        <strong>In-person or specialist appointment required:</strong>
        ${slotCount > 0 ? `${slotCount} appointment times available to book in the Citizen Portal.` : "Book an in-person appointment in the Citizen Portal to complete this step."}
      </div>
    `;
  }

  let paperBlock = "";
  if (step.paper_form && typeof step.paper_form === "object") {
    paperBlock = `
      <div class="ab-note-box">
        <strong>Printable paper form option:</strong>
        ${escapeHtml(step.paper_form.form_title || "Pre-filled paper form")}
        ${step.paper_form.chosen_paper_mail ? " (Selected: Citizen will print and mail instead of electronic sharing)" : " (Available in Citizen Portal if you prefer mail over electronic sharing)"}
      </div>
    `;
  }

  let citationHtml = "";
  if (step.policy_citation) {
    const { label, url } = extractCitation(step.policy_citation);
    citationHtml = url
      ? `<a class="ab-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
      : `<span>${escapeHtml(label)}</span>`;
  }

  return `
    <article class="ab-step-card ${cardCls}">
      <div class="ab-step-top">
        <div>
          <div class="ab-step-agency">${escapeHtml(step.agency || "Provincial Service")}</div>
          <p class="ab-step-action">${escapeHtml(step.action || "Planned action")}</p>
        </div>
        <div class="ab-badges">
          <span class="${badgeCls}">${escapeHtml(formatStatusLabel(step.status))}</span>
          <span class="ab-badge ab-badge-actor">${escapeHtml(formatModeLabel(step.execution_mode))}</span>
          ${step.assigned_actor ? `<span class="ab-badge ab-badge-actor">Owner: ${escapeHtml(step.assigned_actor)}</span>` : ""}
        </div>
      </div>

      ${
        deps.length > 0 || reqs.length > 0 || unlocks.length > 0
          ? `
            <div class="ab-chip-row">
              ${deps.map((d) => `<span class="ab-chip">Depends on: ${escapeHtml(formatToken(d))}</span>`).join("")}
              ${reqs.map((r) => `<span class="ab-chip">Requires: ${escapeHtml(formatToken(r))}</span>`).join("")}
              ${unlocks.map((u) => `<span class="ab-chip ab-chip-unlock">Unlocks: ${escapeHtml(formatToken(u))}</span>`).join("")}
            </div>
          `
          : ""
      }

      ${step.boundary_reason ? `<div class="ab-note-box">${escapeHtml(step.boundary_reason)}</div>` : ""}
      ${appointmentBlock}
      ${paperBlock}

      <div class="ab-step-footer">
        <div>${citationHtml}</div>
        ${step.receipt_id ? `<span class="ab-badge ab-badge-complete">Receipt: ${escapeHtml(step.receipt_id)}</span>` : ""}
      </div>
    </article>
  `;
}

function renderExpressPass(state: WorkflowState): string {
  const pass = state.qr_express_pass;
  if (!pass || !pass.enabled) return "";
  const checklist = Array.isArray(pass.registry_checklist) ? pass.registry_checklist : [];

  return `
    <section class="ab-card" aria-label="Reception pass and visit checklist">
      <h2 class="ab-section-heading">Reception Pass for In-Person Visit</h2>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-bottom:8px;">
        <span class="ab-pass-code">${escapeHtml(pass.pass_code || "PASS-PENDING")}</span>
        <span style="font-size:14px;font-weight:600;">${escapeHtml(pass.clinic_name || "Reception desk handoff ready")}</span>
      </div>
      ${
        checklist.length > 0
          ? `
            <ul class="ab-list">
              ${checklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
            </ul>
          `
          : ""
      }
    </section>
  `;
}

function renderThoughts(state: WorkflowState): string {
  const thoughts = Array.isArray(state.thoughts) ? state.thoughts : [];
  if (thoughts.length === 0) return "";

  return `
    <details class="ab-details">
      <summary>
        <span>Assistant Policy Reasoning</span>
        <span class="ab-badge">${thoughts.length} notes</span>
      </summary>
      <ul class="ab-list">
        ${thoughts.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
      </ul>
    </details>
  `;
}

function renderReceipts(state: WorkflowState): string {
  const receipts = Array.isArray(state.audit_receipts) ? state.audit_receipts : [];
  return `
    <details class="ab-details" ${receipts.length > 0 ? "open" : ""}>
      <summary>
        <span>Official Receipts and Data Sharing Audit</span>
        <span class="ab-badge">${receipts.length} recorded</span>
      </summary>
      ${
        receipts.length === 0
          ? `<p style="margin:10px 0 0 0;font-size:13px;color:#4b5c6b;">No submissions have been sent yet.</p>`
          : receipts
              .map(
                (r) => `
                <div class="ab-receipt-row">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;">
                    <strong>${escapeHtml(r.agency || "Alberta Direct")}</strong>
                    <span class="ab-badge">${escapeHtml(r.reference_id || r.id || "Recorded")}</span>
                  </div>
                  <div style="margin-top:2px;">${escapeHtml(r.action || "")}</div>
                  ${r.data_shared ? `<div style="margin-top:2px;font-size:12px;color:#4b5c6b;">${escapeHtml(r.data_shared)}</div>` : ""}
                </div>
              `
              )
              .join("")
      }
    </details>
  `;
}

function render(): void {
  const root = document.getElementById("app");
  if (!root) return;

  const state = currentState;
  const personaName = state?.persona?.name || "Alberta Resident";
  const personaCity = state?.persona?.city || "Alberta";
  const planStatus = formatStatusLabel(state?.plan_status || "idle");
  const unresolvedConflicts = (state?.conflicts || []).filter((c) => !c.resolved).length;
  const steps = Array.isArray(state?.steps) ? state.steps : [];
  const disabled = busyMessage ? "disabled" : "";

  root.innerHTML = `
    <main class="ab-shell">
      <header class="ab-header">
        <div class="ab-brand">
          <span class="ab-shield">${ALBERTA_SHIELD_SVG}</span>
          <div class="ab-title-group">
            <h1 class="ab-title">Alberta Direct</h1>
            <p class="ab-subtitle">${escapeHtml(personaName)} - ${escapeHtml(personaCity)}</p>
          </div>
        </div>
        <div class="ab-header-actions">
          <span class="ab-pill ab-pill-header">${escapeHtml(planStatus)}</span>
          ${
            unresolvedConflicts > 0
              ? `<span class="ab-pill ab-pill-conflict">${unresolvedConflicts} profile ${unresolvedConflicts === 1 ? "conflict" : "conflicts"}</span>`
              : ""
          }
          <button type="button" class="ab-btn ab-btn-header" id="btn-refresh" ${disabled}>
            Refresh State
          </button>
        </div>
      </header>

      ${busyMessage ? `<div class="ab-banner-info" role="status">${escapeHtml(busyMessage)}</div>` : ""}
      ${actionError ? `<div class="ab-banner-error" role="alert">${escapeHtml(actionError)}</div>` : ""}
      ${state?.error ? `<div class="ab-banner-error" role="alert">${escapeHtml(state.error)}</div>` : ""}
      ${state?.notice ? `<div class="ab-banner-info" role="status">${escapeHtml(state.notice)}</div>` : ""}

      ${
        state
          ? `
            ${renderMetrics(state.metrics, steps)}
            ${renderConsentGate(state)}
            ${renderVerifiedProfile(state)}
            ${renderStepsByWave(steps)}
            ${renderExpressPass(state)}
            ${renderThoughts(state)}
            ${renderReceipts(state)}
          `
          : `
            <section class="ab-card ab-empty">
              Waiting for Alberta Direct workflow state from the Connected Assistant. Click Refresh State to load the latest session.
            </section>
          `
      }
    </main>
  `;

  document.getElementById("btn-refresh")?.addEventListener("click", () => {
    void refreshState();
  });
  document.getElementById("btn-approve")?.addEventListener("click", () => {
    void handleConsentDecision(true);
  });
  document.getElementById("btn-revoke")?.addEventListener("click", () => {
    void handleConsentDecision(false);
  });
}

async function refreshState(): Promise<void> {
  actionError = "";
  busyMessage = "Syncing latest workflow state from Alberta Direct...";
  render();
  try {
    const sessionId = currentState?.session_id || "ab-demo-01";
    const result = await app.callServerTool({
      name: "show_workflow_status",
      arguments: { session_id: sessionId },
    });
    const nextState = extractStructuredState(result);
    if (nextState) {
      currentState = nextState;
    }
  } catch (err) {
    actionError = `Could not refresh state: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    busyMessage = "";
    render();
  }
}

async function handleConsentDecision(approved: boolean): Promise<void> {
  actionError = "";
  busyMessage = approved
    ? "Recording your approval and running approved workflow waves..."
    : "Recording pause and revoking pending approval...";
  render();
  try {
    const sessionId = currentState?.session_id || "ab-demo-01";
    const result = await app.callServerTool({
      name: "approve_pending_action",
      arguments: { session_id: sessionId, approved },
    });
    const nextState = extractStructuredState(result);
    if (nextState) {
      currentState = nextState;
    }
  } catch (err) {
    actionError = `Could not update approval decision: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    busyMessage = "";
    render();
  }
}

// Register all SEP-1865 handlers BEFORE app.connect()
app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
};

app.ontoolinput = () => {
  busyMessage = "Loading Alberta Direct workflow...";
  render();
};

app.ontoolresult = (result) => {
  busyMessage = "";
  actionError = "";
  const nextState = extractStructuredState(result);
  if (nextState) {
    currentState = nextState;
  }
  render();
};

async function init(): Promise<void> {
  render();
  try {
    await app.connect();
    const ctx = app.getHostContext();
    if (ctx?.theme) {
      applyDocumentTheme(ctx.theme);
    }
    if (ctx?.styles?.variables) {
      applyHostStyleVariables(ctx.styles.variables);
    }
  } catch {
    // Allow standalone preview rendering when opened outside an MCP host
  }
}

void init();
