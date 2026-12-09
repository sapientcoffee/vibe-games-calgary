import React, { useState } from "react";
import {
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import type {
  AuditReceipt,
  BookedAppointment,
  QrExpressPass,
  WorkflowStep,
} from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface ReceiptsAndHandoffCardProps {
  receipts: AuditReceipt[];
  qrPass: QrExpressPass;
  bookedAppointment: BookedAppointment | null;
  clinicStep: WorkflowStep | null;
  sessionId: string;
  onSaveOfflineReceipt: () => void;
  savedReceiptTimestamp: string | null;
  onOpenAppointment: (step: WorkflowStep) => void;
  onOpenAuditDrawer: () => void;
}

function InlineQrSvg({ code }: { code: string }) {
  // Deterministic visual QR matrix derived from pass code string
  const size = 11;
  const cells: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 3 && c < 3) ||
        (r < 3 && c >= size - 3) ||
        (r >= size - 3 && c < 3);
      if (inFinder) {
        row.push(true);
      } else {
        const ch = code.charCodeAt((r * size + c) % Math.max(code.length, 1));
        row.push((ch + r * 7 + c * 13) % 2 === 0);
      }
    }
    cells.push(row);
  }

  return (
    <svg
      viewBox="0 0 110 110"
      className="w-28 h-28 bg-white p-1.5 rounded border border-border-subtle shrink-0"
      role="img"
      aria-label={`QR Reception Pass for code ${code}`}
    >
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c * 10}
              y={r * 10}
              width={9}
              height={9}
              fill="#005072"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export const ReceiptsAndHandoffCard: React.FC<ReceiptsAndHandoffCardProps> = ({
  receipts,
  qrPass,
  bookedAppointment,
  clinicStep,
  sessionId,
  onSaveOfflineReceipt,
  savedReceiptTimestamp,
  onOpenAppointment,
  onOpenAuditDrawer,
}) => {
  const [activeTab, setActiveTab] = useState<
    "receipts" | "handoff" | "assistant"
  >("receipts");

  return (
    <section
      aria-label="Official receipts, handoff pass, and connected assistant"
      className="civic-panel overflow-hidden"
    >
      <div
        role="tablist"
        aria-label="Receipts and handoff views"
        className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2.5 border-b border-border-subtle bg-light-surface-container-low"
      >
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "receipts"}
            onClick={() => setActiveTab("receipts")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer bg-transparent ${
              activeTab === "receipts"
                ? "border-sky-blue text-alberta-navy"
                : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            Official Receipts & Sources ({receipts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "handoff"}
            onClick={() => setActiveTab("handoff")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer bg-transparent ${
              activeTab === "handoff"
                ? "border-sky-blue text-alberta-navy"
                : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            In-Person Handoff Pass
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "assistant"}
            onClick={() => setActiveTab("assistant")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer bg-transparent ${
              activeTab === "assistant"
                ? "border-sky-blue text-alberta-navy"
                : "border-transparent text-light-on-surface-variant hover:text-light-on-surface"
            }`}
          >
            Connected Assistant
          </button>
        </div>

        <button
          type="button"
          data-testid="receipts-drawer-toggle"
          onClick={onOpenAuditDrawer}
          className="text-xs font-semibold text-sky-blue hover:underline bg-transparent border-0 pb-2 cursor-pointer"
        >
          Open Full Audit Drawer
        </button>
      </div>

      <div className="p-4">
        {activeTab === "receipts" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-light-on-surface-variant m-0">
                Every filing and consent action records a verifiable receipt ID
                and what personal details were shared.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <SpeakButton
                  id="receipts-tab"
                  text={`Official receipts and sources. ${receipts
                    .map(
                      (rcpt) =>
                        `${rcpt.agency}: ${rcpt.action}. Reference ${rcpt.reference_id}. ${rcpt.data_shared}.`
                    )
                    .join(" ")}`}
                  label="Official receipts"
                />
                <button
                  type="button"
                  onClick={onSaveOfflineReceipt}
                  className="civic-btn civic-btn--ghost text-xs"
                >
                  <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {savedReceiptTimestamp ? "Saved Offline" : "Save Receipt"}
                  </span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="goa-table w-full text-xs">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Agency / Service</th>
                    <th scope="col">Action</th>
                    <th scope="col">Reference ID</th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((rcpt) => (
                    <tr key={rcpt.id}>
                      <td className="font-mono tabular-nums whitespace-nowrap">
                        {new Date(rcpt.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="font-semibold text-alberta-navy">
                        {rcpt.agency}
                      </td>
                      <td>
                        <div>{rcpt.action}</div>
                        <div className="text-light-on-surface-variant">
                          {rcpt.data_shared}
                        </div>
                      </td>
                      <td className="font-mono tabular-nums whitespace-nowrap text-emerald-green font-semibold">
                        {rcpt.reference_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "handoff" && (
          <div className="flex flex-col sm:flex-row items-start gap-4">
            <div className="flex flex-col items-center gap-1.5">
              <InlineQrSvg code={qrPass.pass_code || "AB-OIS-2026-4189"} />
              <span className="font-mono text-xs font-bold text-alberta-navy tabular-nums">
                {qrPass.pass_code || "AB-OIS-2026-4189"}
              </span>
            </div>

            <div className="flex-1 space-y-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-alberta-navy font-bold">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>Edmonton Clinic Reception Pass</span>
                </div>
                <SpeakButton
                  id="handoff-pass-tab"
                  text={`Edmonton Clinic Reception Pass, code ${
                    qrPass.pass_code || "AB-OIS-2026-4189"
                  }. ${
                    bookedAppointment
                      ? `Booked at ${bookedAppointment.clinic_name} on ${bookedAppointment.date} at ${bookedAppointment.time}. Confirmation ${bookedAppointment.confirmation_number}.`
                      : qrPass.clinic_name
                  } Done automatically: Single injury summary prepared for clinic intake, and direct billing flag attached for Workers' Compensation Board of Alberta. Bring in person: ${(
                    qrPass.registry_checklist || []
                  ).join(", ")}.`}
                  label="In-person handoff pass"
                />
              </div>
              <p className="text-xs text-light-on-surface-variant m-0">
                {bookedAppointment
                  ? `Booked at ${bookedAppointment.clinic_name} (${bookedAppointment.date} at ${bookedAppointment.time}) - Confirmation ${bookedAppointment.confirmation_number}`
                  : qrPass.clinic_name}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded bg-emerald-tint text-on-emerald-tint">
                  <div className="font-bold flex items-center gap-1 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Done automatically</span>
                  </div>
                  <ul className="m-0 pl-4 space-y-1">
                    <li>Single injury summary prepared for clinic intake</li>
                    <li>Direct billing flag attached for Workers' Compensation Board of Alberta</li>
                  </ul>
                </div>

                <div className="p-2.5 rounded bg-sky-tint text-on-sky-tint">
                  <div className="font-bold flex items-center gap-1 mb-1">
                    <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bring in person</span>
                  </div>
                  <ul className="m-0 pl-4 space-y-1">
                    {(qrPass.registry_checklist || []).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {clinicStep && !bookedAppointment && (
                <button
                  type="button"
                  onClick={() => onOpenAppointment(clinicStep)}
                  className="civic-btn civic-btn--primary text-xs"
                >
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Make an Appointment Now</span>
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === "assistant" && (
          <div className="space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <Cpu
                  className="w-5 h-5 text-alberta-navy shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold text-sm text-alberta-navy m-0">
                    Connected Assistant Authorization
                  </p>
                  <p className="text-light-on-surface mt-1 mb-0">
                    Your Alberta Direct case can also be inspected or approved
                    through a Connected Assistant using the open Model Context
                    Protocol standard. Every submission still pauses for your
                    explicit approval and can be revoked at any time.
                  </p>
                </div>
              </div>
              <SpeakButton
                id="connected-assistant-tab"
                text="Connected Assistant Authorization. Your Alberta Direct case can also be inspected or approved through a Connected Assistant using the open Model Context Protocol standard. Every submission still pauses for your explicit approval and can be revoked at any time. Scope: Read workflow status and request approval. Instant citizen revoke enabled."
                label="Connected Assistant authorization"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="civic-pill civic-pill--success">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Scope: Read workflow status & request approval
              </span>
              <span className="civic-pill">Instant citizen revoke enabled</span>
            </div>

            <details className="rounded border border-border-subtle bg-light-surface-container-low p-2.5">
              <summary className="font-semibold text-alberta-navy cursor-pointer">
                Technical Model Context Protocol connection proof
              </summary>
              <pre className="mt-2 p-2 rounded bg-light-surface border border-border-subtle text-xs font-mono overflow-x-auto m-0">
{JSON.stringify(
  {
    session_id: sessionId,
    resource_uri: "ui://alberta-workflow/flow",
    tools: [
      "run_citizen_workflow",
      "approve_pending_action",
      "show_workflow_status",
    ],
    consent_guard: "explicit_citizen_approval_required",
  },
  null,
  2
)}
              </pre>
            </details>
          </div>
        )}
      </div>
    </section>
  );
};
