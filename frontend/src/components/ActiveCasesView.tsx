import React, { useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderOpen,
} from "lucide-react";
import type {
  ActiveCase,
  WorkflowState,
  WorkflowStep,
} from "../types/workflow";
import { WorkflowStepCard } from "./WorkflowStepCard";
import { ConsentGateCard } from "./ConsentGateCard";
import { SpeakButton } from "./SpeakButton";

interface ActiveCasesViewProps {
  state: WorkflowState;
  busy: boolean;
  onApproveCaseConsent: (caseId: string) => void;
  onRevokeCaseConsent: (caseId: string) => void;
  onOpenAppointment: (step: WorkflowStep) => void;
  onOpenPaperForm: (step: WorkflowStep) => void;
  onInspectAudit: (step: WorkflowStep | null) => void;
  onOpenInHomeChat: (caseItem: ActiveCase) => void;
}

function formatCaseStatus(status: string): { label: string; pillClass: string } {
  switch (status) {
    case "awaiting_approval":
      return { label: "Needs your approval", pillClass: "civic-pill--warning" };
    case "completed":
      return { label: "Completed", pillClass: "civic-pill--success" };
    case "in_person_ready":
      return { label: "In-person visit ready", pillClass: "civic-pill--success" };
    case "revoked":
      return { label: "Paused by citizen", pillClass: "civic-pill--error" };
    default:
      return { label: "In progress", pillClass: "" };
  }
}

export const ActiveCasesView: React.FC<ActiveCasesViewProps> = ({
  state,
  busy,
  onApproveCaseConsent,
  onRevokeCaseConsent,
  onOpenAppointment,
  onOpenPaperForm,
  onInspectAudit,
  onOpenInHomeChat,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(
    state.active_cases[0]?.id || null
  );

  return (
    <div className="max-w-5xl mx-auto w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-headline-lg font-bold text-alberta-navy m-0">
            Active Cases
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1 mb-0">
            Select any case below to inspect its steps, approve pending actions,
            book an Edmonton appointment, or open a printable paper form.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <SpeakButton
            id="active-cases-header"
            text={`Active Cases. Select any case below to inspect its steps, approve pending actions, book an Edmonton appointment, or open a printable paper form. You currently have ${state.active_cases.length} cases on file.`}
            label="Active Cases overview"
          />
          <span className="civic-pill tabular-nums">
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{state.active_cases.length} cases on file</span>
          </span>
        </div>
      </div>

      {/* Flat, hairline-divided collapsible accordion list */}
      <div className="civic-panel divide-y divide-border-subtle overflow-hidden">
        {state.active_cases.map((caseItem) => {
          const isExpanded = expandedId === caseItem.id;
          const completedSteps = caseItem.steps.filter(
            (s) => s.status === "completed" || s.status === "paper_mail_selected"
          ).length;
          const statusMeta = formatCaseStatus(caseItem.status);
          const paperStep =
            caseItem.steps.find(
              (s) => Boolean(s.paper_form) || s.shares_data_externally
            ) || null;

          return (
            <div key={caseItem.id} className="bg-light-surface">
              <button
                type="button"
                data-testid={`case-toggle-${caseItem.id}`}
                aria-expanded={isExpanded}
                onClick={() =>
                  setExpandedId((prev) =>
                    prev === caseItem.id ? null : caseItem.id
                  )
                }
                className="w-full px-5 py-4 text-left flex flex-wrap items-center justify-between gap-3 bg-transparent border-0 hover:bg-light-surface-container-low cursor-pointer transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-alberta-navy tabular-nums">
                      {caseItem.case_number}
                    </span>
                    <span className={`civic-pill ${statusMeta.pillClass}`}>
                      {statusMeta.label}
                    </span>
                    <span className="text-xs text-light-on-surface-variant tabular-nums">
                      {completedSteps} of {caseItem.steps.length} steps complete
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-alberta-navy m-0">
                    {caseItem.title}
                  </h2>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-xs text-light-on-surface-variant">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Updated{" "}
                      {new Date(caseItem.updated_at).toLocaleDateString()}
                    </span>
                  </span>
                  {isExpanded ? (
                    <ChevronUp
                      className="w-5 h-5 text-alberta-navy"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="w-5 h-5 text-alberta-navy"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-5 pb-5 pt-2 bg-light-surface-container-low space-y-4 border-t border-border-subtle">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="text-sm text-light-on-surface m-0 max-w-3xl">
                      {caseItem.summary}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <SpeakButton
                        id={`case-summary-${caseItem.id}`}
                        text={`Case ${caseItem.case_number}. ${caseItem.title}. Status: ${statusMeta.label}. ${completedSteps} of ${caseItem.steps.length} steps complete. ${caseItem.summary}`}
                        label={caseItem.title}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenInHomeChat(caseItem)}
                        className="civic-btn civic-btn--primary text-xs shrink-0"
                      >
                        <span>Open in Home Chat</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {caseItem.pending_consent.required && (
                    <ConsentGateCard
                      pendingConsent={caseItem.pending_consent}
                      citizenProfile={state.citizen_profile}
                      planStatus={state.plan_status}
                      paperFormStep={paperStep}
                      busy={busy}
                      onApprove={() => onApproveCaseConsent(caseItem.id)}
                      onRevoke={() => onRevokeCaseConsent(caseItem.id)}
                      onOpenPaperForm={onOpenPaperForm}
                    />
                  )}

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold text-alberta-navy m-0">
                      Case Steps
                    </h3>
                    {caseItem.steps.map((step) => (
                      <WorkflowStepCard
                        key={step.id}
                        step={step}
                        emittedArtifacts={state.emitted_artifacts}
                        onOpenAppointment={onOpenAppointment}
                        onOpenPaperForm={onOpenPaperForm}
                        onInspectAudit={(s) => onInspectAudit(s)}
                      />
                    ))}
                  </div>

                  {caseItem.audit_receipts.length > 0 && (
                    <div className="pt-2 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-light-on-surface-variant">
                        Latest receipt:{" "}
                        <strong className="font-mono text-alberta-navy tabular-nums">
                          {caseItem.audit_receipts[0].reference_id}
                        </strong>{" "}
                        ({caseItem.audit_receipts[0].agency})
                      </span>
                      {caseItem.qr_express_pass.enabled && (
                        <span className="font-mono text-emerald-green font-semibold tabular-nums">
                          Reception Pass: {caseItem.qr_express_pass.pass_code}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
