import React, { useEffect, useRef, useState } from "react";
import {
  BellRing,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileUp,
  GitBranch,
  Hand,
  Loader2,
  Mic,
  MicOff,
  PanelRightClose,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import type {
  CommunicationPreset,
  LanguageCode,
  ThemeMode,
  VerificationStatus,
  WorkflowState,
  WorkflowStep,
} from "../types/workflow";
import { UI_COPY } from "../data/demoState";
import { ConsentGateCard } from "./ConsentGateCard";
import { WorkflowStepCard } from "./WorkflowStepCard";
import { MermaidDagView } from "./MermaidDagView";
import { ReceiptsAndHandoffCard } from "./ReceiptsAndHandoffCard";
import { SpeakButton } from "./SpeakButton";

interface HomeWorkspaceProps {
  state: WorkflowState;
  splitOpen: boolean;
  onSetSplitOpen: (open: boolean) => void;
  language: LanguageCode;
  theme: ThemeMode;
  busy: boolean;
  verificationStatus: VerificationStatus;
  uploadedFiles: string[];
  savedReceiptTimestamp: string | null;
  onToggleActingAs: () => void;
  onChangeCommunicationPreset: (preset: CommunicationPreset) => void;
  onToggleHandsFree: () => void;
  onProactiveLaunch: () => void;
  onSendMessage: (
    text: string,
    stageHint?: "research" | "plan_review" | "chat"
  ) => void;
  onBuildPlan: () => void;
  onUploadFile: (file: File, notes?: string) => void;
  onApproveConsent: () => void;
  onRevokeConsent: () => void;
  onOpenAppointment: (step: WorkflowStep) => void;
  onOpenPaperForm: (step: WorkflowStep) => void;
  onInspectAudit: (step: WorkflowStep | null) => void;
  onSaveOfflineReceipt: () => void;
}

export const HomeWorkspace: React.FC<HomeWorkspaceProps> = ({
  state,
  splitOpen,
  onSetSplitOpen,
  language,
  theme,
  busy,
  verificationStatus,
  uploadedFiles,
  savedReceiptTimestamp,
  onToggleActingAs,
  onChangeCommunicationPreset,
  onToggleHandsFree,
  onProactiveLaunch,
  onSendMessage,
  onBuildPlan,
  onUploadFile,
  onApproveConsent,
  onRevokeConsent,
  onOpenAppointment,
  onOpenPaperForm,
  onInspectAudit,
  onSaveOfflineReceipt,
}) => {
  const copy = UI_COPY[language];
  const [draft, setDraft] = useState("");
  const [thinkingOpen, setThinkingOpen] = useState(false);
  const [showDagDiagram, setShowDagDiagram] = useState(false);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatTranscriptRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chatTranscriptRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [state.messages.length, busy]);

  const activePersona =
    state.personas.find((p) => p.id === state.acting_as) || state.personas[0];
  const commPreset: CommunicationPreset =
    state.communication_profile?.preset || "standard_41";
  const handsFreeMode = Boolean(state.communication_profile?.hands_free_mode);

  const paperFormStep =
    state.steps.find(
      (s) => Boolean(s.paper_form) || s.shares_data_externally
    ) || null;

  const clinicStep =
    state.steps.find(
      (s) =>
        s.execution_mode === "manual_in_person" || s.requires_human_interaction
    ) || null;

  const bookedClinicAppointment =
    clinicStep?.appointment || state.appointments[0] || null;

  const wave1Steps = state.steps.filter((s) => s.wave === 1);
  const wave2Steps = state.steps.filter((s) => s.wave >= 2);
  const wave1Done =
    wave1Steps.length > 0 && wave1Steps.every((s) => s.status === "completed");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || busy) return;
    setDraft("");
    onSendMessage(trimmed);
  };

  const handleVoiceMic = () => {
    const SpeechRecognitionCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        }
      ).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      const sampleTranscript = handsFreeMode
        ? "I hurt my right hand on an Edmonton job site and cannot type easily. What do I need to do first?"
        : "I hurt my lower back and shoulder on an Edmonton job site last week. What needs to be done first?";
      if (handsFreeMode) {
        onSendMessage(sampleTranscript, "research");
      } else {
        setDraft(sampleTranscript);
      }
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === "fr" ? "fr-CA" : "en-CA";
      recognition.interimResults = false;
      setListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || "";
        if (transcript) {
          if (handsFreeMode) {
            onSendMessage(transcript);
            setDraft("");
          } else {
            setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        }
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const chatColumn = (
    <div className="flex flex-col gap-3">
      {/* Verified Account Row + Delegate Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="civic-pill civic-pill--success">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.verifiedAccount}</span>
          </span>
          <span className="text-xs font-medium text-light-on-surface-variant">
            {state.persona.city}
          </span>
        </div>

        <button
          type="button"
          data-testid="acting-for-toggle"
          disabled={state.delegate_access?.status === "revoked"}
          title={
            state.delegate_access?.status === "revoked"
              ? "Family delegate access has been revoked in My Data & Conflicts"
              : "Switch between Dev Patel and authorized family delegate"
          }
          onClick={onToggleActingAs}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border-subtle bg-light-surface text-xs font-semibold text-alberta-navy hover:bg-light-surface-dim cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {state.acting_as === "self" ? (
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {copy.actingFor} {activePersona?.label || state.persona.name}
          </span>
        </button>
      </div>

      {/* Adaptive Communication Style (Age/Tone) + Hands-Free Voice (Hand Injury) Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md border border-border-subtle bg-light-surface-dim text-xs"
        aria-label="Communication style and hands-free accessibility controls"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-alberta-navy mr-1">
            Speak to me as:
          </span>
          {(
            [
              { id: "young_adult_18", label: "Age 18 (First-Time Worker)" },
              { id: "standard_41", label: "Age 41 (Standard)" },
              { id: "older_adult_60", label: "Age 60 (Unhurried)" },
            ] as const
          ).map((opt) => {
            const active = commPreset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`comm-preset-${opt.id}`}
                aria-pressed={active}
                disabled={busy}
                onClick={() => onChangeCommunicationPreset(opt.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? "bg-alberta-navy text-white border-alberta-navy"
                    : "bg-light-surface text-alberta-navy border-border-subtle hover:bg-light-surface"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="hands-free-toggle"
          aria-pressed={handsFreeMode}
          disabled={busy}
          onClick={onToggleHandsFree}
          title="Speak instead of typing and auto-read replies aloud (ideal for hand injuries)"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
            handsFreeMode
              ? "bg-sky-blue text-on-sky-blue border-sky-blue"
              : "bg-light-surface text-alberta-navy border-border-subtle hover:bg-light-surface"
          }`}
        >
          <Hand className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {handsFreeMode
              ? "Hands-Free Voice: On (Auto-Send & Read Aloud)"
              : "Hands-Free Voice (Hand Injury Support)"}
          </span>
        </button>
      </div>

      {/* Compact Proactive Next Step Card (Visible above y=700px) */}
      {state.proactive_next_step.visible && !splitOpen && (
        <section
          aria-label="Proactive next step"
          className="vibe-card-consent p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="civic-pill civic-pill--warning">
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{state.proactive_next_step.badge}</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-light-on-surface-variant tabular-nums">
                {state.proactive_next_step.estimated_time}
              </span>
              <SpeakButton
                id="proactive-next-step"
                text={`${state.proactive_next_step.badge}. ${state.proactive_next_step.title}. ${state.proactive_next_step.summary} Estimated time: ${state.proactive_next_step.estimated_time}.`}
                label="Proactive next step"
              />
            </div>
          </div>

          <h1 className="text-headline-md font-bold text-alberta-navy m-0">
            {state.proactive_next_step.title}
          </h1>

          <p className="text-sm text-light-on-surface m-0">
            {state.proactive_next_step.summary}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              data-testid="proactive-launch-cta"
              disabled={busy}
              onClick={onProactiveLaunch}
              className="civic-btn civic-btn--primary min-h-[44px] px-5"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{copy.reviewAndStart}</span>
            </button>
            <button
              type="button"
              data-testid="proactive-trigger-btn"
              disabled={busy}
              onClick={onProactiveLaunch}
              className="civic-btn civic-btn--ghost min-h-[44px] text-xs"
            >
              <span>Inspect Intake Summary & Plan</span>
            </button>
          </div>
        </section>
      )}

      {/* Verification Progress Strip */}
      <div
        data-status={verificationStatus}
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded border border-border-subtle bg-light-surface text-xs"
      >
        <div className="flex items-center gap-2 text-light-on-surface">
          <span
            className={`w-2 h-2 rounded-full ${
              verificationStatus === "streaming"
                ? "bg-warm-amber animate-consent-dot"
                : verificationStatus === "error"
                ? "bg-light-error"
                : "bg-emerald-green"
            }`}
            aria-hidden="true"
          />
          <span className="font-semibold text-alberta-navy">
            {verificationStatus === "streaming"
              ? "Checking official Alberta and federal program rules..."
              : verificationStatus === "error"
              ? "Service attention needed - see status banner above"
              : "Grounded in official Alberta and Service Canada rules"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setThinkingOpen((prev) => !prev)}
          aria-expanded={thinkingOpen}
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-ai bg-transparent border-0 cursor-pointer"
        >
          <Brain className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reasoning ({state.thoughts.length})</span>
          {thinkingOpen ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible Indigo AI Thinking Strip */}
      {thinkingOpen && (
        <div className="rounded-md p-3 bg-indigo-ai-tint text-on-indigo-ai-tint border border-border-subtle text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold">How Alberta Direct checked your options</div>
            <SpeakButton
              id="ai-reasoning"
              text={`How Alberta Direct checked your options. ${state.thoughts.join(" ")}`}
              label="Alberta Direct reasoning"
            />
          </div>
          <ul className="m-0 pl-4 space-y-1">
            {state.thoughts.map((thought, idx) => (
              <li key={idx}>{thought}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Interactive Request/Response Chat Transcript */}
      <div
        ref={chatTranscriptRef}
        aria-label="Conversation with Alberta Direct"
        className="civic-panel p-4 space-y-3 max-h-[420px] overflow-y-auto"
      >
        {state.messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isUser ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  isUser
                    ? "bg-alberta-navy text-on-alberta-navy"
                    : "bg-light-surface-container-low text-light-on-surface border-l-4 border-sky-blue"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">{msg.content}</div>
                  <SpeakButton
                    id={`chat-msg-${msg.id}`}
                    text={msg.content}
                    label={
                      isUser ? "Your message" : "Alberta Direct response"
                    }
                    variant="icon"
                    inverted={isUser}
                  />
                </div>

                {msg.uploaded_file_name && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-light-surface text-alberta-navy text-xs font-semibold">
                    <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Attached: {msg.uploaded_file_name}</span>
                  </div>
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-border-subtle flex flex-wrap gap-2">
                    {msg.citations.map((cit) => (
                      <a
                        key={cit.url}
                        href={cit.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-blue hover:underline"
                      >
                        <span>{cit.label}</span>
                        <ExternalLink
                          className="w-3 h-3"
                          aria-hidden="true"
                        />
                      </a>
                    ))}
                  </div>
                )}

                {msg.offer_plan_build && (
                  <div className="mt-3 pt-2 border-t border-border-subtle">
                    <button
                      type="button"
                      data-testid="build-plan-btn"
                      disabled={busy}
                      onClick={onBuildPlan}
                      className="civic-btn civic-btn--primary min-h-[44px] px-4 text-sm"
                    >
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>{copy.buildPlan}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {busy && (
          <div
            data-testid="chat-thinking-indicator"
            role="status"
            aria-live="polite"
            className="flex flex-col items-start"
          >
            <div className="max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed bg-light-surface-container-low text-light-on-surface border-l-4 border-sky-blue inline-flex items-center gap-2">
              <Loader2
                className="w-4 h-4 text-sky-blue animate-spin shrink-0"
                aria-hidden="true"
              />
              <span>
                Checking official Alberta and Service Canada guidance...
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Uploaded Document Proofs */}
      {uploadedFiles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {uploadedFiles.map((fname, idx) => (
            <span
              key={`${fname}-${idx}`}
              className="civic-pill civic-pill--success"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Uploaded: {fname}</span>
            </span>
          ))}
        </div>
      )}

      {/* Multimodal Chat Composer + 2 Starter Chips */}
      <form
        onSubmit={handleSubmit}
        className="civic-panel p-3 space-y-2.5"
        aria-label="Ask Alberta Direct"
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.txt,.md"
            className="hidden"
            aria-label="Upload injury paperwork, discharge photo, or paystub"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                const attachedNote = draft.trim();
                onUploadFile(file, attachedNote);
                if (attachedNote) setDraft("");
                e.target.value = "";
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach discharge slip or paystub"
            aria-label="Attach discharge slip or paystub"
            className="p-2.5 rounded border border-border-subtle bg-light-surface hover:bg-light-surface-dim text-alberta-navy cursor-pointer shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
          >
            <FileUp className="w-4 h-4" aria-hidden="true" />
          </button>

          <input
            type="text"
            data-testid="home-chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={copy.chatPlaceholder}
            aria-label="Message Alberta Direct"
            className="flex-1 min-w-0 px-3 py-2.5 min-h-[44px] rounded border border-border-subtle bg-light-surface text-sm text-light-on-surface"
          />

          <button
            type="button"
            onClick={handleVoiceMic}
            aria-label={
              listening ? "Stop voice input" : "Start voice dictation"
            }
            title="Voice input"
            className={`px-3 min-h-[44px] rounded-full inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 border-0 ${
              listening
                ? "bg-light-error text-light-on-error"
                : "bg-sky-blue text-on-sky-blue hover:bg-sky-blue-hover"
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-4 h-4" aria-hidden="true" />
                <span className="inline-flex items-center gap-0.5 h-4">
                  <span className="w-0.5 h-3 bg-white wave-bar-1" />
                  <span className="w-0.5 h-4 bg-white wave-bar-2" />
                  <span className="w-0.5 h-3 bg-white wave-bar-3" />
                  <span className="w-0.5 h-4 bg-white wave-bar-4" />
                  <span className="w-0.5 h-2.5 bg-white wave-bar-5" />
                </span>
              </>
            ) : (
              <Mic className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="submit"
            data-testid="home-chat-submit"
            disabled={busy || !draft.trim()}
            className="civic-btn civic-btn--primary min-h-[44px] px-4 shrink-0 disabled:opacity-50"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{copy.send}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="preset-1"
            disabled={busy}
            onClick={() => onSendMessage(copy.preset1, "research")}
            className="px-3 py-1.5 rounded-full border border-border-subtle bg-light-surface-container-low hover:bg-sky-tint text-xs font-medium text-alberta-navy cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {copy.preset1}
          </button>
          <button
            type="button"
            data-testid="preset-2"
            disabled={busy}
            onClick={() => onSendMessage(copy.preset2, "plan_review")}
            className="px-3 py-1.5 rounded-full border border-border-subtle bg-light-surface-container-low hover:bg-sky-tint text-xs font-medium text-alberta-navy cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {copy.preset2}
          </button>
        </div>
      </form>
    </div>
  );

  if (!splitOpen) {
    return (
      <div className="max-w-2xl mx-auto w-full transition-all duration-200">
        {chatColumn}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-5 items-start transition-all duration-200">
      {/* Left 40%: Continuous Request/Response Agent Chat */}
      <div className="min-w-0">{chatColumn}</div>

      {/* Right 60%: Plan Review & Execution Board */}
      <div className="min-w-0 space-y-4">
        {/* Review Your Plan Banner + Collapse Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-md bg-sky-tint text-on-sky-tint border border-border-subtle">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-alberta-navy m-0">
              {state.pending_consent.required
                ? "Review Your Plan"
                : "Workplace Injury Support Plan"}
            </h2>
            <p className="text-xs m-0 mt-0.5">
              {state.pending_consent.required
                ? "Nothing has been sent yet. Review each step below before approving."
                : "Approved filings are complete with receipts. Finish your in-person Edmonton clinic booking below."}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SpeakButton
              id="plan-review-banner"
              text={
                state.pending_consent.required
                  ? "Review Your Plan. Nothing has been sent yet. Review each step below before approving."
                  : "Workplace Injury Support Plan. Approved filings are complete with receipts. Finish your in-person Edmonton clinic booking below."
              }
              label="Plan overview"
            />
            <button
              type="button"
              onClick={() => onSetSplitOpen(false)}
              className="civic-btn civic-btn--ghost text-xs"
            >
              <PanelRightClose className="w-4 h-4" aria-hidden="true" />
              <span>{copy.collapseChat}</span>
            </button>
          </div>
        </div>

        {/* Card B: Citizen Approval & Safety Gate (above y=700px at 1280x720) */}
        <ConsentGateCard
          pendingConsent={state.pending_consent}
          citizenProfile={state.citizen_profile}
          planStatus={state.plan_status}
          paperFormStep={paperFormStep}
          busy={busy}
          onApprove={onApproveConsent}
          onRevoke={onRevokeConsent}
          onOpenPaperForm={onOpenPaperForm}
        />

        {/* Compact KPI Row (tabular-nums) */}
        <section aria-label="Key plan metrics" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-light-on-surface-variant">
              Key Plan Metrics
            </span>
            <SpeakButton
              id="plan-kpis"
              text={`Estimated bi-weekly pay: ${state.metrics.estimated_biweekly_benefit}. Target first payment: ${state.metrics.target_first_payment_days} days. Forms combined: ${state.metrics.forms_eliminated} into 1. Steps complete: ${state.metrics.steps_completed} of ${state.metrics.steps_total}.`}
              label="Key plan metrics"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="civic-panel p-3">
              <div className="text-xs text-light-on-surface-variant">
                Estimated Bi-Weekly Pay
              </div>
              <div className="text-2xl font-bold text-alberta-navy tabular-nums">
                {state.metrics.estimated_biweekly_benefit}
              </div>
            </div>
            <div className="civic-panel p-3">
              <div className="text-xs text-light-on-surface-variant">
                Target First Payment
              </div>
              <div className="text-2xl font-bold text-alberta-navy tabular-nums">
                {state.metrics.target_first_payment_days} days
              </div>
            </div>
            <div className="civic-panel p-3">
              <div className="text-xs text-light-on-surface-variant">
                Forms Combined
              </div>
              <div className="text-2xl font-bold text-emerald-green tabular-nums">
                {state.metrics.forms_eliminated} into 1
              </div>
            </div>
            <div className="civic-panel p-3">
              <div className="text-xs text-light-on-surface-variant">
                Steps Complete
              </div>
              <div className="text-2xl font-bold text-alberta-navy tabular-nums">
                {state.metrics.steps_completed} / {state.metrics.steps_total}
              </div>
            </div>
          </div>
        </section>

        {/* Card A: Cross-Agency Action Plan & Wave Stepper */}
        <section
          aria-label="Cross-agency action plan"
          className="civic-panel p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`civic-pill ${
                  wave1Done ? "civic-pill--success" : "civic-pill--warning"
                }`}
              >
                Wave 1: Claim & Employer Notice ({wave1Steps.length})
              </span>
              <span className="text-xs text-light-on-surface-variant">
                unlocks
              </span>
              <span className="civic-pill">
                Wave 2: Income, Clinic & Backup Bridge ({wave2Steps.length})
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <SpeakButton
                id="action-plan-overview"
                text={`Cross-agency action plan. Wave 1 has ${wave1Steps.length} steps for claim and employer notice, which unlocks Wave 2 with ${wave2Steps.length} steps for income, clinic, and backup bridge. ${state.steps.map((s) => `Wave ${s.wave}: ${s.agency}. ${s.action}`).join(" ")}`}
                label="Cross-agency action plan"
              />
              <button
                type="button"
                onClick={() => setShowDagDiagram((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-subtle bg-light-surface text-xs font-semibold text-alberta-navy hover:bg-light-surface-dim cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showDagDiagram ? "Hide Step Diagram" : "Show Step Diagram"}</span>
              </button>
            </div>
          </div>

          {showDagDiagram && (
            <MermaidDagView steps={state.steps} theme={theme} />
          )}

          <div className="space-y-2.5">
            {state.steps.map((step) => (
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
        </section>

        {/* Card C: 3-Tab Official Receipts, In-Person Handoff Pass & Connected Assistant */}
        <ReceiptsAndHandoffCard
          receipts={state.audit_receipts}
          qrPass={state.qr_express_pass}
          bookedAppointment={bookedClinicAppointment}
          clinicStep={clinicStep}
          sessionId={state.session_id}
          onSaveOfflineReceipt={onSaveOfflineReceipt}
          savedReceiptTimestamp={savedReceiptTimestamp}
          onOpenAppointment={onOpenAppointment}
          onOpenAuditDrawer={() => onInspectAudit(null)}
        />
      </div>
    </div>
  );
};
