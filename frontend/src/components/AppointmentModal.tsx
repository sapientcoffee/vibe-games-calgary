import React, { useEffect, useState } from "react";
import { Calendar, CheckCircle2, MapPin, Phone, X } from "lucide-react";
import type { AppointmentOption, WorkflowStep } from "../types/workflow";
import { SpeakButton } from "./SpeakButton";

interface AppointmentModalProps {
  step: WorkflowStep | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: (
    stepId: string,
    slot: AppointmentOption,
    appointmentType: "in_person" | "specialist_call"
  ) => void;
}

const FALLBACK_SLOTS: AppointmentOption[] = [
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
];

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  step,
  busy,
  onClose,
  onConfirm,
}) => {
  const slots =
    step && step.appointment_options && step.appointment_options.length > 0
      ? step.appointment_options
      : FALLBACK_SLOTS;

  const [appointmentType, setAppointmentType] = useState<
    "in_person" | "specialist_call"
  >("in_person");
  const [selectedSlotId, setSelectedSlotId] = useState<string>(slots[0].id);

  useEffect(() => {
    if (step) {
      const nextSlots =
        step.appointment_options && step.appointment_options.length > 0
          ? step.appointment_options
          : FALLBACK_SLOTS;
      setSelectedSlotId(nextSlots[0].id);
      setAppointmentType("in_person");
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

  if (!step) return null;

  const chosenSlot = slots.find((s) => s.id === selectedSlotId) || slots[0];
  const modalSpeechText = [
    `Make an appointment for ${step.agency}. ${step.action}.`,
    "Available Edmonton clinic time slots:",
    ...slots.map(
      (slot) =>
        `${slot.date} at ${slot.time}, ${slot.clinic_name}, ${slot.address}, care team ${slot.provider}.`
    ),
  ].join(" ");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="appointment-modal-title"
    >
      <div className="w-full max-w-xl rounded-lg bg-light-surface border border-border-subtle shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-subtle bg-light-surface-container-low">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-alberta-navy" aria-hidden="true" />
            <h2
              id="appointment-modal-title"
              className="text-base font-bold text-alberta-navy m-0"
            >
              Make an Appointment
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SpeakButton
              id={`appointment-modal-${step.id}`}
              text={modalSpeechText}
              label="Appointment options"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close appointment dialog"
              className="p-1.5 rounded hover:bg-light-surface-dim bg-transparent border-0 cursor-pointer text-light-on-surface"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="text-sm text-light-on-surface">
            <p className="font-semibold text-alberta-navy m-0">{step.agency}</p>
            <p className="text-xs text-light-on-surface-variant mt-1 mb-0">
              {step.action}
            </p>
          </div>

          <fieldset className="border-0 p-0 m-0 space-y-2">
            <legend className="text-xs font-bold text-alberta-navy mb-1">
              1. Choose appointment format
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label
                className={`flex items-center gap-2 p-3 rounded border cursor-pointer text-sm ${
                  appointmentType === "in_person"
                    ? "border-sky-blue bg-sky-tint text-on-sky-tint font-semibold"
                    : "border-border-subtle bg-light-surface text-light-on-surface"
                }`}
              >
                <input
                  type="radio"
                  name="appointment_type"
                  checked={appointmentType === "in_person"}
                  onChange={() => setAppointmentType("in_person")}
                />
                <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>In-person visit (Recommended)</span>
              </label>
              <label
                className={`flex items-center gap-2 p-3 rounded border cursor-pointer text-sm ${
                  appointmentType === "specialist_call"
                    ? "border-sky-blue bg-sky-tint text-on-sky-tint font-semibold"
                    : "border-border-subtle bg-light-surface text-light-on-surface"
                }`}
              >
                <input
                  type="radio"
                  name="appointment_type"
                  checked={appointmentType === "specialist_call"}
                  onChange={() => setAppointmentType("specialist_call")}
                />
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Phone / Video call with a specialist</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="border-0 p-0 m-0 space-y-2">
            <legend className="text-xs font-bold text-alberta-navy mb-1">
              2. Select Edmonton location and available time slot
            </legend>
            <div className="space-y-2">
              {slots.map((slot) => {
                const selected = slot.id === selectedSlotId;
                return (
                  <label
                    key={slot.id}
                    className={`flex items-start gap-2.5 p-3 rounded border cursor-pointer ${
                      selected
                        ? "border-sky-blue bg-sky-tint"
                        : "border-border-subtle bg-light-surface hover:bg-light-surface-container-low"
                    }`}
                  >
                    <input
                      type="radio"
                      name="clinic_slot"
                      checked={selected}
                      onChange={() => setSelectedSlotId(slot.id)}
                      className="mt-1"
                    />
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-alberta-navy text-sm">
                        {slot.date} at {slot.time} - {slot.clinic_name}
                      </div>
                      <div className="text-light-on-surface">
                        {slot.address}
                      </div>
                      <div className="text-light-on-surface-variant">
                        Care team: {slot.provider}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t border-border-subtle bg-light-surface-container-low">
          <button
            type="button"
            onClick={onClose}
            className="civic-btn civic-btn--ghost min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-appointment-btn"
            disabled={busy}
            onClick={() => onConfirm(step.id, chosenSlot, appointmentType)}
            className="civic-btn civic-btn--approve min-h-[44px] px-5"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{busy ? "Booking..." : "Confirm Appointment"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
