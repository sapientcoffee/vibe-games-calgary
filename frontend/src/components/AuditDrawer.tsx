import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import type { WorkflowState, WorkflowStep } from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface AuditDrawerProps {
  open: boolean;
  state: WorkflowState;
  focusedStep: WorkflowStep | null;
  onClose: () => void;
}

export const AuditDrawer: React.FC<AuditDrawerProps> = ({
  open,
  state,
  focusedStep,
  onClose,
}) => {
  const [tab, setTab] = useState<"civic" | "boundaries" | "technical">("civic");

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeTabSpeech =
    tab === "civic"
      ? [
          focusedStep
            ? `Selected step: ${focusedStep.agency}. ${focusedStep.policy_citation}.`
            : "",
          `Why some steps cannot be automated: ${state.honest_boundaries.join(" ")}`,
          `Shared upon your approval: ${state.data_minimization.shared.join(", ")}.`,
          `Withheld by default: ${state.data_minimization.withheld.join(", ")}.`,
          `Chronological receipts: ${state.audit_receipts
            .map(
              (r) =>
                `${r.agency}, ${r.action}, reference ${r.reference_id}.`
            )
            .join(" ")}`,
        ]
          .filter(Boolean)
          .join(" ")
      : tab === "boundaries"
      ? `Real versus mocked ledger. ${state.real_vs_mocked
          .map(
            (row) =>
              `${row.capability}: ${row.status === "real" ? "Real" : "Mocked"}. ${row.detail}`
          )
          .join(" ")}`
      : `Path to production integration. ${state.path_to_real}`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      data-testid="agent-activity-rail"
      aria-labelledby="audit-drawer-title"
    >
      <div className="w-full max-w-2xl h-full bg-light-surface border-l border-border-subtle flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle bg-light-surface-container-low">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="w-5 h-5 text-alberta-navy"
              aria-hidden="true"
            />
            <h2
              id="audit-drawer-title"
              className="text-base font-bold text-alberta-navy m-0"
            >
              Policy, Data Minimization & Official Receipts
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SpeakButton
              id={`audit-drawer-${tab}`}
              text={activeTabSpeech}
              label="Policy and audit details"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close audit drawer"
              className="p-1.5 rounded hover:bg-light-surface-dim bg-transparent border-0 cursor-pointer text-light-on-surface"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Audit inspector tabs"
          className="flex items-center gap-1 px-5 pt-2 border-b border-border-subtle bg-light-surface"
        >
          <button
            type="button"
            role="tab"
            data-testid="audit-tab-civic"
            aria-selected={tab === "civic"}
            onClick={() => setTab("civic")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer bg-transparent ${
              tab === "civic"
                ? "border-sky-blue text-alberta-navy"
                : "border-transparent text-light-on-surface-variant"
            }`}
          >
            Official Receipts & Data Minimization
          </button>
          <button
            type="button"
            role="tab"
            data-testid="audit-tab-boundaries"
            aria-selected={tab === "boundaries"}
            onClick={() => setTab("boundaries")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer bg-transparent ${
              tab === "boundaries"
                ? "border-sky-blue text-alberta-navy"
                : "border-transparent text-light-on-surface-variant"
            }`}
          >
            Real vs. Mocked Ledger
          </button>
          <button
            type="button"
            role="tab"
            data-testid="audit-tab-technical"
            aria-selected={tab === "technical"}
            onClick={() => setTab("technical")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer bg-transparent ${
              tab === "technical"
                ? "border-sky-blue text-alberta-navy"
                : "border-transparent text-light-on-surface-variant"
            }`}
          >
            Path to Real Blueprint
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-sm">
          {tab === "civic" && (
            <>
              {focusedStep && (
                <div className="p-3.5 rounded bg-sky-tint text-on-sky-tint text-xs space-y-1">
                  <div className="font-bold">
                    Selected Step: {focusedStep.agency}
                  </div>
                  <div>{focusedStep.policy_citation}</div>
                </div>
              )}

              <div className="goa-callout m-0">
                <p className="font-bold text-alberta-navy m-0 mb-1.5 text-sm">
                  Why some steps cannot be automated
                </p>
                <ul className="m-0 pl-4 space-y-1.5 text-xs">
                  {state.honest_boundaries.map((boundary, idx) => (
                    <li key={idx}>{boundary}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-emerald-tint text-on-emerald-tint">
                  <div className="font-bold flex items-center gap-1.5 mb-1.5">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Shared Upon Your Approval</span>
                  </div>
                  <ul className="m-0 pl-4 space-y-1">
                    {state.data_minimization.shared.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded bg-light-surface-container-low border border-border-subtle">
                  <div className="font-bold text-alberta-navy flex items-center gap-1.5 mb-1.5">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>Withheld by Default</span>
                  </div>
                  <ul className="m-0 pl-4 space-y-1 text-light-on-surface">
                    {state.data_minimization.withheld.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-alberta-navy m-0">
                  Chronological Official Receipt Log
                </h3>
                <div className="space-y-2">
                  {state.audit_receipts.map((rcpt) => (
                    <div
                      key={rcpt.id}
                      data-testid="tool-trace-card"
                      className="p-3 rounded border border-border-subtle bg-light-surface-container-low text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-alberta-navy">
                          {rcpt.agency}
                        </span>
                        <span className="font-mono tabular-nums text-emerald-green font-semibold">
                          {rcpt.reference_id}
                        </span>
                      </div>
                      <p className="m-0 text-light-on-surface">{rcpt.action}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-light-on-surface-variant">
                        <span>{rcpt.data_shared}</span>
                        <span className="font-mono tabular-nums">
                          {new Date(rcpt.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <h3 className="text-sm font-bold text-alberta-navy m-0">
                  Public Official Sources
                </h3>
                <div className="flex flex-col gap-1.5">
                  <a
                    href="https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-blue hover:underline font-medium"
                  >
                    <span>Workers' Compensation Board of Alberta - Report an Injury</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href="https://www.alberta.ca/long-term-illness-injury-leave"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-blue hover:underline font-medium"
                  >
                    <span>Alberta Employment Standards - Long-Term Illness and Injury Leave</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href="https://www.canada.ca/en/services/benefits/ei/ei-sickness.html"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-blue hover:underline font-medium"
                  >
                    <span>Service Canada - Employment Insurance Sickness Benefits</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </>
          )}

          {tab === "boundaries" && (
            <div className="space-y-3">
              <p className="text-xs text-light-on-surface-variant m-0">
                Full transparency on which parts of this prototype run live
                today and which ministry endpoints are simulated safely for
                demonstration.
              </p>
              <table className="goa-table w-full text-xs">
                <thead>
                  <tr>
                    <th scope="col">Capability</th>
                    <th scope="col">Status</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {state.real_vs_mocked.map((row, idx) => (
                    <tr key={idx}>
                      <td className="font-semibold text-alberta-navy">
                        {row.capability}
                      </td>
                      <td>
                        <span
                          className={`civic-pill ${
                            row.status === "real"
                              ? "civic-pill--success"
                              : "civic-pill--warning"
                          }`}
                        >
                          {row.status === "real" ? "REAL" : "MOCKED"}
                        </span>
                      </td>
                      <td>{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "technical" && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded bg-light-surface-container-low border border-border-subtle space-y-2">
                <h3 className="text-sm font-bold text-alberta-navy m-0">
                  Path to Production Integration
                </h3>
                <p className="m-0 text-light-on-surface leading-relaxed">
                  {state.path_to_real}
                </p>
              </div>

              <details className="rounded border border-border-subtle bg-light-surface-container-low p-3">
                <summary className="font-semibold text-alberta-navy cursor-pointer">
                  Inspect Emitted Artifacts & Session State Summary
                </summary>
                <pre className="mt-2 p-2.5 rounded bg-light-surface border border-border-subtle text-xs font-mono overflow-x-auto m-0">
{JSON.stringify(
  {
    session_id: state.session_id,
    plan_status: state.plan_status,
    emitted_artifacts: state.emitted_artifacts,
    steps_completed: state.metrics.steps_completed,
    steps_total: state.metrics.steps_total,
  },
  null,
  2
)}
                </pre>
              </details>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
