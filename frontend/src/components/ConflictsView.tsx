import React, { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileText,
  Maximize2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import type { EmergencyDepartmentVisit, WorkflowState } from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface ConflictsViewProps {
  state: WorkflowState;
  busy: boolean;
  onResolveConflict: (conflictId: string, selectedValue: string) => void;
  onRevokeDelegateAccess: () => void;
}

function formatReadableTimestamp(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-CA", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export const ConflictsView: React.FC<ConflictsViewProps> = ({
  state,
  busy,
  onResolveConflict,
  onRevokeDelegateAccess,
}) => {
  const [selections, setSelections] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const conflict of state.conflicts) {
      if (conflict.selected_value) {
        initial[conflict.id] = conflict.selected_value;
      } else if (conflict.options[0]) {
        initial[conflict.id] = conflict.options[0].value;
      }
    }
    return initial;
  });

  const [expandedReport, setExpandedReport] =
    useState<EmergencyDepartmentVisit | null>(null);

  const unresolvedCount = state.conflicts.filter((c) => !c.resolved).length;
  const erVisits = state.citizen_profile.er_visits || [];
  const delegate = state.delegate_access;

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-bold text-alberta-navy m-0">
            My Data & Conflicts
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1 mb-0">
            Review what we know about you, inspect your Emergency Department visit
            timestamps and medical report, manage who can act on your behalf, and
            resolve mismatches between records.
          </p>
        </div>
        <SpeakButton
          id="conflicts-page-header"
          text="My Data and Conflicts. Review what we know about you, inspect your Emergency Department visit timestamps and medical report, manage who can act on your behalf, and resolve mismatches between records."
          label="My Data and Conflicts overview"
        />
      </div>

      {/* Section 1: Current Conflicts in Details */}
      <section aria-label="Current conflicts in details" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-headline-md font-bold text-alberta-navy m-0">
            Records Requiring Your Confirmation
          </h2>
          <span
            className={`civic-pill ${
              unresolvedCount > 0 ? "civic-pill--warning" : "civic-pill--success"
            }`}
          >
            {unresolvedCount > 0
              ? `${unresolvedCount} mismatch to confirm`
              : "All records synced"}
          </span>
        </div>

        {state.conflicts.map((conflict) => {
          const chosen =
            selections[conflict.id] || conflict.options[0]?.value || "";
          return (
            <article
              key={conflict.id}
              className={`p-4 rounded-md ${
                conflict.resolved ? "vibe-step-auto" : "vibe-card-consent"
              } space-y-3`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {conflict.resolved ? (
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-green"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="w-5 h-5 text-light-warning"
                      aria-hidden="true"
                    />
                  )}
                  <h3 className="text-base font-bold text-alberta-navy m-0">
                    {conflict.field_label}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <SpeakButton
                    id={`conflict-${conflict.id}`}
                    text={`${conflict.field_label}. Status: ${
                      conflict.resolved ? "Synced" : "Conflict"
                    }. Options: ${conflict.options
                      .map((opt) => `${opt.value}, from ${opt.source}`)
                      .join("; ")}. Affects ${conflict.affected_services.join(
                      " and "
                    )}.`}
                    label={conflict.field_label}
                  />
                  <span
                    className={`civic-pill ${
                      conflict.resolved
                        ? "civic-pill--success"
                        : "civic-pill--warning"
                    }`}
                  >
                    {conflict.resolved ? "Synced" : "Conflict"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {conflict.options.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-2.5 p-3 rounded border cursor-pointer text-sm ${
                      chosen === opt.value
                        ? "border-sky-blue bg-sky-tint"
                        : "border-border-subtle bg-light-surface"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`conflict-${conflict.id}`}
                      checked={chosen === opt.value}
                      disabled={conflict.resolved}
                      onChange={() =>
                        setSelections((prev) => ({
                          ...prev,
                          [conflict.id]: opt.value,
                        }))
                      }
                      className="mt-1"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-alberta-navy">
                        {opt.value}
                      </div>
                      <div className="text-xs text-light-on-surface-variant">
                        Source: {opt.source}
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-light-on-surface-variant">
                  Affects: {conflict.affected_services.join(" and ")}
                </span>
                {!conflict.resolved && (
                  <button
                    type="button"
                    disabled={busy || !chosen}
                    onClick={() => onResolveConflict(conflict.id, chosen)}
                    className="civic-btn civic-btn--approve min-h-[44px]"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Confirm & Sync Selected</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Section 2: What We Know About You (Verified Profile + Authorized Delegate + ER Visits) */}
      <section
        aria-label="What we know about you"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        <div className="lg:col-span-5 space-y-5">
          <div className="civic-panel p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="w-5 h-5 text-emerald-green shrink-0"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-alberta-navy m-0">
                  What We Know About You (Verified Profile)
                </h2>
              </div>
              <SpeakButton
                id="verified-profile-card"
                text={`What we know about you, verified profile. Source: ${
                  state.citizen_profile.source
                }. ${state.citizen_profile.verified_fields
                  .map((f) => `${f.label}: ${f.masked_value}`)
                  .join(". ")}.`}
                label="Verified profile"
              />
            </div>
            <p className="text-xs text-light-on-surface-variant m-0">
              Source: {state.citizen_profile.source}
            </p>
            <dl className="divide-y divide-border-subtle m-0">
              {state.citizen_profile.verified_fields.map((field) => (
                <div key={field.key} className="py-2.5">
                  <dt className="text-xs font-semibold text-light-on-surface-variant">
                    {field.label}
                  </dt>
                  <dd className="m-0 mt-0.5 text-sm font-semibold text-alberta-navy font-mono tabular-nums">
                    {field.masked_value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Authorized Family Delegate Access Card */}
          {delegate && (
            <div
              data-testid="delegate-access-card"
              className={`p-4 rounded-md space-y-3 border ${
                delegate.status === "active"
                  ? "civic-panel border-sky-blue"
                  : "bg-light-surface-dim border-border-subtle"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {delegate.status === "active" ? (
                    <UserCheck
                      className="w-5 h-5 text-alberta-navy shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldAlert
                      className="w-5 h-5 text-light-warning shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <h2 className="text-base font-bold text-alberta-navy m-0">
                    Who Can Act on Your Behalf
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <SpeakButton
                    id="delegate-access-card"
                    text={
                      delegate.status === "active"
                        ? `Who can act on your behalf. Active for this issue only. ${delegate.delegate_name}, Dev's wife, has the ability to act on Dev's behalf for dealing with this workplace injury issue only, Case ${delegate.scope_case_number}. ${delegate.scope_description}`
                        : `Who can act on your behalf. Access revoked. ${delegate.delegate_name}, Dev's wife, can no longer act on Dev's behalf. Only Dev Patel can view or submit actions for this case.`
                    }
                    label="Who can act on your behalf"
                  />
                  <span
                    data-testid="delegate-access-status"
                    className={`civic-pill ${
                      delegate.status === "active"
                        ? "civic-pill--success"
                        : "civic-pill--warning"
                    }`}
                  >
                    {delegate.status === "active"
                      ? "Active - This Issue Only"
                      : "Access Revoked"}
                  </span>
                </div>
              </div>

              {delegate.status === "active" ? (
                <>
                  <p className="text-sm text-light-on-surface m-0">
                    <strong>{delegate.delegate_name}</strong> (Dev's wife) has
                    the ability to act on Dev's behalf{" "}
                    <strong>
                      for dealing with this workplace injury issue only
                    </strong>{" "}
                    (Case{" "}
                    <span className="font-mono tabular-nums">
                      {delegate.scope_case_number}
                    </span>
                    ).
                  </p>
                  <p className="text-xs text-light-on-surface-variant m-0">
                    {delegate.scope_description}
                  </p>
                  <div className="text-xs text-light-on-surface-variant tabular-nums">
                    Permission granted:{" "}
                    {formatReadableTimestamp(delegate.granted_at)}
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      data-testid="revoke-delegate-access-btn"
                      disabled={busy}
                      onClick={onRevokeDelegateAccess}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[44px] rounded border border-light-error bg-light-error-container text-light-on-error-container text-sm font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      <UserX className="w-4 h-4" aria-hidden="true" />
                      <span>Revoke Access</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-1.5 text-sm">
                  <p className="font-semibold text-alberta-navy m-0">
                    {delegate.delegate_name} (Dev's wife) can no longer act on
                    Dev's behalf.
                  </p>
                  <p className="text-xs text-light-on-surface-variant m-0">
                    Access for Case{" "}
                    <span className="font-mono tabular-nums">
                      {delegate.scope_case_number}
                    </span>{" "}
                    was revoked on{" "}
                    <span className="tabular-nums">
                      {formatReadableTimestamp(delegate.revoked_at)}
                    </span>
                    . Only Dev Patel can view or submit actions for this case.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-5">
          {/* Emergency Department Visits & Medical Report Card */}
          {erVisits.length > 0 && (
            <div
              data-testid="er-visits-card"
              className="civic-panel p-4 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock
                    className="w-5 h-5 text-alberta-navy shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-bold text-alberta-navy m-0">
                    Emergency Department (ER) Visits & Medical Report
                  </h2>
                </div>
                <span className="civic-pill civic-pill--success">
                  {erVisits.length}{" "}
                  {erVisits.length === 1 ? "visit logged" : "visits logged"}
                </span>
              </div>

              {erVisits.map((visit) => (
                <article
                  key={visit.id}
                  className="rounded-md border border-border-subtle bg-light-surface p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-alberta-navy m-0">
                        {visit.facility}
                      </h3>
                      <div className="text-xs text-light-on-surface-variant mt-0.5">
                        Attending Physician: {visit.attending_physician} ·{" "}
                        {visit.triage_level}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <SpeakButton
                        id={`er-visit-${visit.id}`}
                        text={`Emergency Department visit at ${visit.facility}. Attending physician: ${visit.attending_physician}. ${visit.triage_level}. Arrival: ${visit.arrived_label}. Discharge: ${visit.discharged_label}. ${visit.clinical_summary}`}
                        label={visit.facility}
                      />
                      <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded bg-sky-tint text-on-sky-tint font-semibold">
                        {visit.visit_id}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-light-surface-dim rounded p-2.5 border border-border-subtle">
                    <div>
                      <div className="font-semibold text-light-on-surface-variant">
                        Emergency Department Arrival
                      </div>
                      <div
                        data-testid="er-visit-arrived-timestamp"
                        className="font-mono font-semibold text-alberta-navy tabular-nums mt-0.5"
                      >
                        {visit.arrived_label}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-light-on-surface-variant">
                        Emergency Department Discharge
                      </div>
                      <div
                        data-testid="er-visit-discharged-timestamp"
                        className="font-mono font-semibold text-alberta-navy tabular-nums mt-0.5"
                      >
                        {visit.discharged_label}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-light-on-surface m-0">
                    {visit.clinical_summary}
                  </p>

                  {/* Medical Report Image Preview */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-alberta-navy">
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Emergency Department Medical Report</span>
                      </span>
                      <button
                        type="button"
                        data-testid="view-er-report-btn"
                        onClick={() => setExpandedReport(visit)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded border border-border-subtle bg-light-surface text-xs font-semibold text-alberta-navy hover:bg-light-surface-dim cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View Full Report</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedReport(visit)}
                      aria-label={`Open full view of ${visit.report_title}`}
                      className="block w-full p-2 rounded border border-border-subtle bg-light-surface-dim hover:border-sky-blue transition-colors cursor-pointer text-left"
                    >
                      <img
                        src={visit.report_image_url}
                        alt={visit.report_title}
                        data-testid="er-medical-report-image"
                        className="w-full max-h-[340px] object-contain rounded bg-white"
                      />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Connected Services Table */}
          <div className="civic-panel p-4 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-alberta-navy m-0">
                Services Currently Using Your Data
              </h2>
              <SpeakButton
                id="connected-services-table"
                text={`Services currently using your data. Workers' Compensation Board of Alberta: Single injury summary, Emergency Department discharge report, masked Alberta Health Care Insurance Plan number, verified paystub. Status: ${
                  unresolvedCount > 0 ? "Conflict" : "Synced"
                }. Edmonton Occupational Injury Service Clinic: Name, injury summary, Emergency Department visit timestamp, QR Reception Pass for direct billing. Status: Synced. Service Canada Employment Insurance Sickness Benefits: Withheld until you approve electronic sharing or print and mail Form SC-INS-5140-BRIDGE. Status: On Hold.`}
                label="Services currently using your data"
              />
            </div>
            <table className="goa-table w-full text-xs">
              <thead>
                <tr>
                  <th scope="col">Provincial or Federal Service</th>
                  <th scope="col">Shared Information</th>
                  <th scope="col">Record Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-semibold text-alberta-navy">
                    Workers' Compensation Board of Alberta
                  </td>
                  <td>
                    Single injury summary, Emergency Department discharge report,
                    masked Alberta Health Care Insurance Plan number, verified
                    paystub
                  </td>
                  <td>
                    <span
                      className={`civic-pill ${
                        unresolvedCount > 0
                          ? "civic-pill--warning"
                          : "civic-pill--success"
                      }`}
                    >
                      {unresolvedCount > 0 ? "Conflict" : "Synced"}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold text-alberta-navy">
                    Edmonton Occupational Injury Service Clinic
                  </td>
                  <td>
                    Name, injury summary, Emergency Department visit timestamp,
                    QR Reception Pass for direct billing
                  </td>
                  <td>
                    <span className="civic-pill civic-pill--success">Synced</span>
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold text-alberta-navy">
                    Service Canada (Employment Insurance Sickness Benefits)
                  </td>
                  <td>
                    Withheld until you approve electronic sharing or print and
                    mail Form SC-INS-5140-BRIDGE
                  </td>
                  <td>
                    <span className="civic-pill">On Hold</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Full-Size ER Medical Report Modal */}
      {expandedReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="er-report-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setExpandedReport(null)}
        >
          <div
            className="bg-light-surface rounded-lg border border-border-subtle shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border-subtle">
              <div className="min-w-0">
                <h2
                  id="er-report-modal-title"
                  className="text-sm font-bold text-alberta-navy m-0 truncate"
                >
                  {expandedReport.report_title}
                </h2>
                <p className="text-xs text-light-on-surface-variant m-0 mt-0.5 tabular-nums">
                  {expandedReport.arrived_label} –{" "}
                  {expandedReport.discharged_label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedReport(null)}
                aria-label="Close medical report preview"
                className="p-2 rounded border border-border-subtle bg-light-surface text-light-on-surface hover:bg-light-surface-dim cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto bg-light-surface-dim">
              <img
                src={expandedReport.report_image_url}
                alt={expandedReport.report_title}
                className="w-full h-auto rounded border border-border-subtle bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
