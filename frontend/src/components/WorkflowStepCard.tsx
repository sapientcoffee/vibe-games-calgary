import React, { useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Gavel,
  Printer,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { WorkflowStep } from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface WorkflowStepCardProps {
  step: WorkflowStep;
  emittedArtifacts: Record<string, string>;
  onOpenAppointment: (step: WorkflowStep) => void;
  onOpenPaperForm: (step: WorkflowStep) => void;
  onInspectAudit: (step: WorkflowStep) => void;
}

const ARTIFACT_LABELS: Record<string, string> = {
  incident_narrative: "Single Injury Summary",
  health_care_number: "Alberta Health Care Insurance Plan Number",
  employer_name: "Employer Name",
  incident_date_location: "Injury Date & Job Site",
  supervisor_contact: "Supervisor Contact",
  wcb_claim_number: "Workers' Compensation Claim Number",
  employer_notice_id: "Employer Notice Reference",
  net_weekly_earnings: "Verified Net Earnings",
  direct_deposit_account: "Masked Direct Deposit",
  payout_schedule_id: "Wage Replacement Schedule",
  preferred_clinic_slot: "Edmonton Clinic Slot",
  ois_appointment_id: "Clinic Appointment Confirmation",
  ei_bridge_ref: "Service Canada Bridge Reference",
  leave_summary_ref: "Job-Protected Leave Summary",
};

function humanizeArtifact(key: string): string {
  return (
    ARTIFACT_LABELS[key] ||
    key
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function extractCitationUrl(citation: string): string | null {
  const match = citation.match(/https?:\/\/[^\s,]+/);
  return match ? match[0] : null;
}

export const WorkflowStepCard: React.FC<WorkflowStepCardProps> = ({
  step,
  emittedArtifacts,
  onOpenAppointment,
  onOpenPaperForm,
  onInspectAudit,
}) => {
  const [expanded, setExpanded] = useState(false);

  const isCompleted = step.status === "completed";
  const isPaperMail =
    step.status === "paper_mail_selected" ||
    Boolean(step.paper_form?.chosen_paper_mail);
  const isBoundary =
    step.execution_mode === "manual_in_person" ||
    step.execution_mode === "professional_review";
  const needsHumanAppointment =
    isBoundary || step.requires_human_interaction === true;
  const offersPaperForm =
    Boolean(step.paper_form) || step.shares_data_externally === true;

  let containerClass = "vibe-step-consent";
  if (isCompleted || isPaperMail) {
    containerClass = "vibe-step-auto";
  } else if (isBoundary) {
    containerClass = "vibe-step-boundary";
  } else if (step.execution_mode === "auto_api") {
    containerClass = "vibe-step-auto";
  }

  const citationUrl = extractCitationUrl(step.policy_citation || "");

  const statusText = isCompleted
    ? "Completed"
    : isPaperMail
    ? "Paper form ready to mail"
    : isBoundary
    ? "In-person visit required"
    : step.status === "revoked"
    ? "Paused by citizen"
    : step.status === "awaiting_approval"
    ? "Awaiting your approval"
    : "Ready after Wave 1";

  const stepSpeechText = [
    `Wave ${step.wave}. ${step.agency}. Status: ${statusText}. Assigned to ${step.assigned_actor}.`,
    step.action,
    step.required_inputs.length > 0
      ? `Requires: ${step.required_inputs.map(humanizeArtifact).join(", ")}.`
      : "",
    step.emitted_artifacts.length > 0
      ? `Unlocks: ${step.emitted_artifacts.map(humanizeArtifact).join(", ")}.`
      : "",
    step.appointment
      ? `Appointment confirmed for ${step.appointment.date} at ${step.appointment.time} at ${step.appointment.clinic_name}, ${step.appointment.address}. Confirmation ${step.appointment.confirmation_number}.`
      : "",
    step.boundary_reason ? `Service boundary: ${step.boundary_reason}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={`${containerClass} p-3.5 transition-colors`}
      aria-label={`${step.agency} - ${statusText}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="mt-0.5 shrink-0">
            {isCompleted || isPaperMail ? (
              <CheckCircle2
                className="w-5 h-5 text-emerald-green"
                aria-hidden="true"
              />
            ) : isBoundary ? (
              <Gavel className="w-5 h-5 text-sky-blue" aria-hidden="true" />
            ) : (
              <span
                className="inline-block w-3 h-3 mt-1 rounded-full bg-warm-amber animate-consent-dot"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-light-surface text-alberta-navy border border-border-subtle tabular-nums">
                Wave {step.wave}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-light-surface text-light-on-surface-variant border border-border-subtle">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {step.assigned_actor}
              </span>
              <span className="text-xs font-semibold text-light-on-surface">
                {statusText}
              </span>
            </div>

            <h4 className="text-sm font-bold text-alberta-navy m-0">
              {step.agency}
            </h4>
            <p className="text-sm text-light-on-surface mt-1 mb-0">
              {step.action}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <SpeakButton
            id={`step-${step.id}`}
            text={stepSpeechText}
            label={`Wave ${step.wave}: ${step.agency}`}
          />
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold text-alberta-navy bg-light-surface border border-border-subtle hover:bg-light-surface-dim cursor-pointer shrink-0"
          >
            <span>{expanded ? "Hide Details" : "View Details"}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Artifact Dependency Chips (Requires -> Unlocks) */}
      {(step.required_inputs.length > 0 || step.emitted_artifacts.length > 0) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          {step.required_inputs.length > 0 && (
            <span className="text-light-on-surface-variant font-medium">
              Requires:
            </span>
          )}
          {step.required_inputs.map((inp) => (
            <span
              key={inp}
              className="px-2 py-0.5 rounded bg-light-surface border border-border-subtle text-light-on-surface"
            >
              {humanizeArtifact(inp)}
              {emittedArtifacts[inp] ? ` (${emittedArtifacts[inp]})` : ""}
            </span>
          ))}
          {step.emitted_artifacts.length > 0 && (
            <>
              <ArrowRight
                className="w-3.5 h-3.5 text-light-on-surface-variant"
                aria-hidden="true"
              />
              <span className="text-light-on-surface-variant font-medium">
                Unlocks:
              </span>
              {step.emitted_artifacts.map((art) => (
                <span
                  key={art}
                  className="px-2 py-0.5 rounded bg-light-surface border border-border-subtle font-semibold text-alberta-navy tabular-nums"
                >
                  {humanizeArtifact(art)}
                  {emittedArtifacts[art] ? `: ${emittedArtifacts[art]}` : ""}
                </span>
              ))}
            </>
          )}
        </div>
      )}

      {/* Booked Appointment Summary */}
      {step.appointment && (
        <div className="mt-3 p-2.5 rounded bg-light-surface border border-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <p className="font-bold text-emerald-green m-0">
              Appointment confirmed ({step.appointment.date} at{" "}
              {step.appointment.time})
            </p>
            <p className="text-light-on-surface m-0">
              {step.appointment.clinic_name} - {step.appointment.address}
            </p>
            <p className="font-mono text-light-on-surface-variant tabular-nums m-0">
              Confirmation: {step.appointment.confirmation_number}
            </p>
          </div>
          <button
            type="button"
            data-testid="book-appointment-btn"
            onClick={() => onOpenAppointment(step)}
            className="civic-btn civic-btn--ghost text-xs"
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reschedule</span>
          </button>
        </div>
      )}

      {/* Action Buttons for In-Person / Human Interaction and Printable Paper Forms */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {needsHumanAppointment && !step.appointment && (
          <button
            type="button"
            data-testid="book-appointment-btn"
            onClick={() => onOpenAppointment(step)}
            className="civic-btn civic-btn--primary min-h-[40px]"
          >
            <Calendar className="w-4 h-4" aria-hidden="true" />
            <span>Make an Appointment</span>
          </button>
        )}

        {offersPaperForm && (
          <button
            type="button"
            data-testid="paper-form-btn"
            onClick={() => onOpenPaperForm(step)}
            className="civic-btn civic-btn--ghost min-h-[40px]"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>
              {isPaperMail
                ? "View Printable Paper Form (Mail Selected)"
                : "View Printable Paper Form"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onInspectAudit(step)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold text-sky-blue hover:underline bg-transparent border-0 cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Read Official Rule & Audit</span>
        </button>

        {citationUrl && (
          <a
            href={citationUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-blue hover:underline"
          >
            <span>Official Program Page</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* Expandable Step Detail Strip */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-border-subtle space-y-2 text-xs text-light-on-surface">
          {step.boundary_reason && (
            <div className="goa-callout m-0">
              <p className="font-semibold text-alberta-navy m-0 mb-1">
                Honest service boundary
              </p>
              <p className="m-0">{step.boundary_reason}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 text-light-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Policy basis: {step.policy_citation}
            </span>
            {step.receipt_id && (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-green">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                Receipt: {step.receipt_id}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
};
