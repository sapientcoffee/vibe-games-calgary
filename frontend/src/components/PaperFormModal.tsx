import React, { useEffect, useState } from "react";
import { Download, Mail, Printer, X } from "lucide-react";
import type { PaperFormField, WorkflowStep } from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface PaperFormModalProps {
  step: WorkflowStep | null;
  busy: boolean;
  onClose: () => void;
  onChoosePaperMail: (stepId: string, formCode: string) => void;
}

export const PaperFormModal: React.FC<PaperFormModalProps> = ({
  step,
  busy,
  onClose,
  onChoosePaperMail,
}) => {
  const [fields, setFields] = useState<PaperFormField[]>([]);

  useEffect(() => {
    if (step?.paper_form) {
      setFields(step.paper_form.prefilled_fields.map((f) => ({ ...f })));
    }
  }, [step]);

  useEffect(() => {
    if (!step) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [step, onClose]);

  if (!step || !step.paper_form) return null;

  const form = step.paper_form;
  const formSpeechText = [
    `Pre-populated printable paper form: ${form.form_title}, form code ${form.form_code}.`,
    `Recipient department: ${form.recipient_agency}. Mailing address: ${form.mailing_address}.`,
    form.instructions,
    "Pre-filled details:",
    ...fields.map((f) => `${f.label}: ${f.value}.`),
    `Enclosures checklist: ${form.enclosures.join(", ")}.`,
  ].join(" ");

  const handlePrint = () => {
    document.body.classList.add("printing-paper-form");
    window.print();
    window.setTimeout(() => {
      document.body.classList.remove("printing-paper-form");
    }, 500);
  };

  const handleDownloadCopy = () => {
    const lines = [
      "GOVERNMENT OF ALBERTA - PRE-POPULATED PRINTABLE PAPER FORM",
      `Form Title: ${form.form_title}`,
      `Form Code: ${form.form_code}`,
      `Recipient Department: ${form.recipient_agency}`,
      `Mailing Address: ${form.mailing_address}`,
      "",
      "PRE-FILLED CITIZEN DETAILS:",
      ...fields.map((f) => `- ${f.label}: ${f.value}`),
      "",
      "ENCLOSURES CHECKLIST:",
      ...form.enclosures.map((item) => `[ ] ${item}`),
      "",
      "Signature: ______________________________   Date: ________________",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${form.form_code}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      data-testid="paper-form-modal"
      aria-labelledby="paper-form-modal-title"
    >
      <div className="w-full max-w-2xl rounded-lg bg-light-surface border border-border-subtle shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-border-subtle bg-light-surface-container-low">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-alberta-navy" aria-hidden="true" />
            <h2
              id="paper-form-modal-title"
              className="text-base font-bold text-alberta-navy m-0"
            >
              Pre-Populated Printable Paper Form
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SpeakButton
              id={`paper-form-${form.form_code}`}
              text={formSpeechText}
              label={`Printable paper form ${form.form_code}`}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close printable paper form"
              className="p-1.5 rounded hover:bg-light-surface-dim bg-transparent border-0 cursor-pointer text-light-on-surface"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          id="printable-paper-form-sheet"
          className="p-5 overflow-y-auto space-y-4 bg-light-surface text-light-on-surface"
        >
          <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-alberta-navy">
            <div className="flex items-center gap-3">
              <img
                src="/goa-brand/alberta-shield.svg"
                alt="Province of Alberta Shield"
                className="h-9 w-auto"
              />
              <div>
                <p className="text-xs font-semibold text-light-on-surface-variant m-0">
                  Prepared via Alberta Direct for Paper Mailing
                </p>
                <h3 className="text-base font-bold text-alberta-navy m-0">
                  {form.form_title}
                </h3>
              </div>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-light-surface-dim border border-border-subtle tabular-nums shrink-0">
              {form.form_code}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3 rounded bg-light-surface-container-low border border-border-subtle">
            <div>
              <span className="font-bold text-alberta-navy block">
                Recipient Ministry or Federal Department
              </span>
              <span>{form.recipient_agency}</span>
            </div>
            <div>
              <span className="font-bold text-alberta-navy block">
                Mailing Address
              </span>
              <span>{form.mailing_address}</span>
            </div>
          </div>

          <p className="text-xs text-light-on-surface-variant m-0">
            {form.instructions}
          </p>

          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-alberta-navy m-0">
              Your Pre-Filled Verified Profile Fields (Editable Before Printing)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fields.map((field, index) => (
                <label key={field.label} className="block text-xs">
                  <span className="font-semibold text-light-on-surface block mb-1">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    value={field.value}
                    onChange={(e) => {
                      const next = [...fields];
                      next[index] = { ...next[index], value: e.target.value };
                      setFields(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-border-subtle bg-light-surface text-sm text-light-on-surface"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="p-3 rounded border border-border-subtle bg-light-surface-container-low text-xs space-y-1.5">
            <div className="font-bold text-alberta-navy">
              Enclosures Checklist
            </div>
            <ul className="m-0 pl-4 space-y-1">
              {form.enclosures.map((enc, idx) => (
                <li key={idx}>{enc}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-border-subtle text-xs">
            <div>
              <div className="border-b border-light-outline h-8" />
              <span className="text-light-on-surface-variant mt-1 block">
                Applicant Signature
              </span>
            </div>
            <div>
              <div className="border-b border-light-outline h-8" />
              <span className="text-light-on-surface-variant mt-1 block">
                Date Signed (YYYY-MM-DD)
              </span>
            </div>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-border-subtle bg-light-surface-container-low">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="print-paper-form-btn"
              onClick={handlePrint}
              className="civic-btn civic-btn--primary min-h-[44px]"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print Form</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCopy}
              className="civic-btn civic-btn--ghost min-h-[44px]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Copy</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="choose-paper-mail-btn"
            disabled={busy}
            onClick={() => onChoosePaperMail(step.id, form.form_code)}
            className="civic-btn civic-btn--approve min-h-[44px]"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>
              {busy ? "Saving Preference..." : "I Will Mail This Myself"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
