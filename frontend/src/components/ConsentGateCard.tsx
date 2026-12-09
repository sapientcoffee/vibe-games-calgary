import React from "react";
import { CheckCircle2, Lock, Printer, ShieldAlert, XCircle } from "lucide-react";
import type {
  CitizenProfile,
  PendingConsent,
  WorkflowStep,
} from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface ConsentGateCardProps {
  pendingConsent: PendingConsent;
  citizenProfile: CitizenProfile;
  planStatus: string;
  paperFormStep: WorkflowStep | null;
  busy: boolean;
  onApprove: () => void;
  onRevoke: () => void;
  onOpenPaperForm: (step: WorkflowStep) => void;
}

export const ConsentGateCard: React.FC<ConsentGateCardProps> = ({
  pendingConsent,
  citizenProfile,
  planStatus,
  paperFormStep,
  busy,
  onApprove,
  onRevoke,
  onOpenPaperForm,
}) => {
  if (!pendingConsent.required) {
    const statusMessage =
      planStatus === "revoked"
        ? "Approval revoked. Zero personal details were transmitted."
        : "Approved by citizen. Wave 1 and Wave 2 automated steps have been recorded with receipts below.";

    return (
      <section
        aria-label="Citizen approval status"
        className={`rounded-md p-3.5 border ${
          planStatus === "revoked"
            ? "bg-light-error-container border-light-error text-light-on-error-container"
            : "bg-emerald-tint border-border-subtle text-on-emerald-tint"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {planStatus === "revoked" ? (
              <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
            <div className="text-sm font-semibold">{statusMessage}</div>
          </div>
          <SpeakButton
            id="consent-status-banner"
            text={statusMessage}
            label="Citizen approval status"
          />
        </div>
      </section>
    );
  }

  const consentSpeechText = [
    "Your approval is required before anything is sent.",
    pendingConsent.plain_language_summary,
    "Masked personal details shared upon approval:",
    ...citizenProfile.verified_fields
      .slice(0, 4)
      .map(
        (field) =>
          `${field.label}: ${field.masked_value}. Shared with ${field.shared_with.join(", ")}.`
      ),
  ].join(" ");

  return (
    <section
      aria-label="Citizen approval and safety gate"
      className="vibe-card-consent p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <ShieldAlert
            className="w-5 h-5 text-light-warning shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-alberta-navy m-0">
                Your Approval Is Required Before Anything Is Sent
              </h3>
              <span className="civic-pill civic-pill--success">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Proof: Verified Once
              </span>
              <span className="civic-pill">Scope: One-Time Filing</span>
            </div>
            <p className="text-sm text-light-on-surface mt-1 mb-0">
              {pendingConsent.plain_language_summary}
            </p>
          </div>
        </div>
        <SpeakButton
          id="consent-gate-card"
          text={consentSpeechText}
          label="Citizen approval summary"
        />
      </div>

      {/* Your Verified Profile (Tell It Once) Summary */}
      <div className="rounded bg-light-surface-container-low border border-border-subtle p-3">
        <p className="text-xs font-bold text-alberta-navy m-0 mb-2">
          Your Verified Profile (Tell It Once) - Masked Personal Details Shared
          Upon Approval
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {citizenProfile.verified_fields.slice(0, 4).map((field) => (
            <div
              key={field.key}
              className="text-xs bg-light-surface px-2.5 py-1.5 rounded border border-border-subtle"
            >
              <div className="font-semibold text-light-on-surface">
                {field.label}
              </div>
              <div className="font-mono text-alberta-navy tabular-nums">
                {field.masked_value}
              </div>
              <div className="text-light-on-surface-variant">
                Shared with: {field.shared_with.join(", ")}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          data-testid="consent-approve-btn"
          disabled={busy}
          onClick={onApprove}
          className="civic-btn civic-btn--approve min-h-[44px] px-5 text-sm font-bold disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{busy ? "Submitting Approved Steps..." : "Approve & Submit Now"}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onRevoke}
          className="civic-btn civic-btn--ghost min-h-[44px] text-sm"
        >
          Revoke & Hold
        </button>

        {paperFormStep && (
          <button
            type="button"
            data-testid="paper-form-btn"
            onClick={() => onOpenPaperForm(paperFormStep)}
            className="civic-btn civic-btn--ghost min-h-[44px] text-sm"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>View Printable Paper Form</span>
          </button>
        )}
      </div>
    </section>
  );
};
