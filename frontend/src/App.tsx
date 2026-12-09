import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import type {
  ActiveCase,
  ActiveView,
  AppMode,
  AppointmentOption,
  CommunicationPreset,
  HealthStatus,
  LanguageCode,
  ThemeMode,
  VerificationStatus,
  WorkflowState,
  WorkflowStep,
} from "./types/workflow";
import {
  applyDemoAppointmentBooking,
  applyDemoChatTurn,
  applyDemoCommunicationProfile,
  applyDemoConflictResolve,
  applyDemoConsentApproval,
  applyDemoPaperFormMail,
  applyDemoRevokeDelegateAccess,
  applyDemoToggleServiceConnection,
  cloneInitialDemoState,
  syncPrimaryCase,
} from "./data/demoState";
import {
  approveLiveConsent,
  bookLiveAppointment,
  buildAppointmentPayload,
  fetchHealth,
  fetchWorkflowState,
  resetLiveWorkflow,
  resolveLiveConflict,
  revokeLiveDelegateAccess,
  runLiveWorkflow,
  selectLivePaperForm,
  toggleLiveServiceConnection,
  triggerLiveProactive,
  updateLiveCommunicationProfile,
  uploadLiveDocument,
} from "./api/client";
import { TopBar } from "./components/TopBar";
import { HomeWorkspace } from "./components/HomeWorkspace";
import { ActiveCasesView } from "./components/ActiveCasesView";
import { ConnectedServicesView } from "./components/ConnectedServicesView";
import { ConflictsView } from "./components/ConflictsView";
import { AuditDrawer } from "./components/AuditDrawer";
import { AppointmentModal } from "./components/AppointmentModal";
import { PaperFormModal } from "./components/PaperFormModal";
import { GoaFooter } from "./components/GoaFooter";
import { VoicePlaybackBar } from "./components/VoicePlaybackBar";
import { SpeechProvider, useSpeech } from "./context/SpeechContext";

const SAVED_RECEIPT_KEY = "alberta_direct_saved_receipts_v1";

function normalizeIncomingState(incoming: Partial<WorkflowState>): WorkflowState {
  const base = cloneInitialDemoState();
  const merged: WorkflowState = {
    ...base,
    ...incoming,
    persona: { ...base.persona, ...(incoming.persona || {}) },
    delegate_access: incoming.delegate_access
      ? { ...(base.delegate_access || {}), ...incoming.delegate_access }
      : base.delegate_access,
    communication_profile: incoming.communication_profile
      ? {
          ...(base.communication_profile || {
            preset: "standard_41",
            age: 41,
            label: "Standard Plain Language (Age 41)",
            short_label: "Age 41",
            audience_summary: "",
            tone_guidance: "",
            hands_free_mode: false,
          }),
          ...incoming.communication_profile,
        }
      : base.communication_profile,
    citizen_profile: {
      ...base.citizen_profile,
      ...(incoming.citizen_profile || {}),
      verified_fields:
        incoming.citizen_profile?.verified_fields ||
        base.citizen_profile.verified_fields,
      er_visits:
        incoming.citizen_profile?.er_visits || base.citizen_profile.er_visits,
    },
    proactive_next_step: {
      ...base.proactive_next_step,
      ...(incoming.proactive_next_step || {}),
    },
    metrics: { ...base.metrics, ...(incoming.metrics || {}) },
    pending_consent: {
      ...base.pending_consent,
      ...(incoming.pending_consent || {}),
    },
    qr_express_pass: {
      ...base.qr_express_pass,
      ...(incoming.qr_express_pass || {}),
    },
    data_minimization: {
      ...base.data_minimization,
      ...(incoming.data_minimization || {}),
    },
    steps:
      incoming.steps && incoming.steps.length > 0 ? incoming.steps : base.steps,
    active_cases:
      incoming.active_cases && incoming.active_cases.length > 0
        ? incoming.active_cases
        : base.active_cases,
    messages:
      incoming.messages && incoming.messages.length > 0
        ? incoming.messages
        : base.messages,
    audit_receipts:
      incoming.audit_receipts && incoming.audit_receipts.length > 0
        ? incoming.audit_receipts
        : base.audit_receipts,
    conflicts:
      incoming.conflicts && incoming.conflicts.length > 0
        ? incoming.conflicts
        : base.conflicts,
    connected_services:
      incoming.connected_services && incoming.connected_services.length > 0
        ? incoming.connected_services
        : base.connected_services,
    thoughts:
      incoming.thoughts && incoming.thoughts.length > 0
        ? incoming.thoughts
        : base.thoughts,
    honest_boundaries:
      incoming.honest_boundaries && incoming.honest_boundaries.length > 0
        ? incoming.honest_boundaries
        : base.honest_boundaries,
    real_vs_mocked:
      incoming.real_vs_mocked && incoming.real_vs_mocked.length > 0
        ? incoming.real_vs_mocked
        : base.real_vs_mocked,
  };
  return syncPrimaryCase(merged);
}

export function App() {
  const [language, setLanguage] = useState<LanguageCode>("en");

  return (
    <SpeechProvider language={language}>
      <AppShell language={language} setLanguage={setLanguage} />
    </SpeechProvider>
  );
}

interface AppShellProps {
  language: LanguageCode;
  setLanguage: React.Dispatch<React.SetStateAction<LanguageCode>>;
}

function AppShell({ language, setLanguage }: AppShellProps) {
  const [appMode, setAppMode] = useState<AppMode>("fixture");
  const [activeView, setActiveView] = useState<ActiveView>("home");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const {
    autoReadback: voiceReadback,
    toggleAutoReadback,
    speakIfAuto,
    speak,
    stop: stopSpeech,
  } = useSpeech();

  const [state, setState] = useState<WorkflowState>(() =>
    cloneInitialDemoState()
  );
  const [splitOpen, setSplitOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>("complete");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([
    "Royal-Alexandra-Discharge-Slip.pdf",
    "Northstar-Recent-Paystub.pdf",
  ]);
  const [savedReceiptTimestamp, setSavedReceiptTimestamp] = useState<
    string | null
  >(() => {
    try {
      return window.localStorage.getItem(SAVED_RECEIPT_KEY);
    } catch {
      return null;
    }
  });

  const [auditOpen, setAuditOpen] = useState(false);
  const [focusedAuditStep, setFocusedAuditStep] =
    useState<WorkflowStep | null>(null);
  const [appointmentModalStep, setAppointmentModalStep] =
    useState<WorkflowStep | null>(null);
  const [paperFormModalStep, setPaperFormModalStep] =
    useState<WorkflowStep | null>(null);

  // Sync theme attribute on documentElement
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const speakText = useCallback(
    (text: string) => {
      speakIfAuto(`auto-reply-${Date.now()}`, text, "Alberta Direct reply");
    },
    [speakIfAuto]
  );

  const handleReadPage = useCallback(() => {
    const mainEl = document.getElementById("main-content");
    if (!mainEl) return;
    const clone = mainEl.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("button, svg, .no-print, script, style").forEach((el) => {
      el.remove();
    });
    const text = (clone.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) return;
    const pageLabel =
      activeView === "home"
        ? "Home workspace"
        : activeView === "active_cases"
        ? "Active Cases page"
        : activeView === "services"
        ? "Connected Services page"
        : "My Data & Conflicts page";
    speak("read-current-page", text, pageLabel);
  }, [activeView, speak]);

  const syncLiveNow = useCallback(async () => {
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const [h, wf] = await Promise.all([fetchHealth(), fetchWorkflowState()]);
      setHealth(h);
      const normalized = normalizeIncomingState(wf);
      setState(normalized);
      if (
        normalized.plan_status === "plan_review" ||
        normalized.plan_status === "approved" ||
        normalized.plan_status === "completed"
      ) {
        setSplitOpen(true);
      }
      setVerificationStatus("complete");
    } catch (err) {
      setHealth({
        status: "unreachable",
        live_ready: false,
        adk_reachable: false,
        agent_status: "unreachable",
      });
      setLiveError(
        err instanceof Error
          ? err.message
          : "Unable to connect to live backend services."
      );
      setVerificationStatus("error");
    }
  }, []);

  // Poll Live Mode health + workflow state while Live Mode is active
  useEffect(() => {
    if (appMode !== "live") {
      setLiveError(null);
      return;
    }
    syncLiveNow();
    const timer = window.setInterval(() => {
      fetchHealth()
        .then((h) => setHealth(h))
        .catch(() => {
          setHealth({
            status: "unreachable",
            live_ready: false,
            adk_reachable: false,
            agent_status: "unreachable",
          });
        });
    }, 10000);
    return () => window.clearInterval(timer);
  }, [appMode, syncLiveNow]);

  const handleResetDemo = useCallback(async () => {
    stopSpeech();
    setLiveError(null);
    setAuditOpen(false);
    setAppointmentModalStep(null);
    setPaperFormModalStep(null);
    setSplitOpen(false);
    setActiveView("home");
    setUploadedFiles([
      "Royal-Alexandra-Discharge-Slip.pdf",
      "Northstar-Recent-Paystub.pdf",
    ]);

    if (appMode === "fixture") {
      setState(cloneInitialDemoState());
      setVerificationStatus("complete");
      return;
    }

    setBusy(true);
    setVerificationStatus("streaming");
    try {
      const resetState = await resetLiveWorkflow();
      setState(normalizeIncomingState(resetState));
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Failed to reset live session."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  }, [appMode, stopSpeech]);

  // Global Alt+R shortcut for Reset Demo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "r" || e.key === "R")) {
        e.preventDefault();
        handleResetDemo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleResetDemo]);

  const handleSelectMode = (nextMode: AppMode) => {
    setAppMode(nextMode);
    if (nextMode === "fixture") {
      setLiveError(null);
      setVerificationStatus("complete");
    }
  };

  const handleToggleActingAs = () => {
    setState((prev) => {
      if (prev.delegate_access?.status === "revoked") {
        return syncPrimaryCase({ ...prev, acting_as: "self" });
      }
      const nextActor =
        prev.acting_as === "self" ? "delegate-priya" : "self";
      return syncPrimaryCase({ ...prev, acting_as: nextActor });
    });
  };

  const handleProactiveLaunch = async () => {
    setActiveView("home");
    if (appMode === "fixture") {
      const { nextState } = applyDemoChatTurn(
        state,
        "Review my Royal Alexandra Hospital Emergency Department intake and build my step-by-step Workplace Injury Support plan.",
        "plan_review"
      );
      setState(nextState);
      setSplitOpen(true);
      setVerificationStatus("complete");
      const last = nextState.messages[nextState.messages.length - 1];
      if (last?.role === "assistant") speakText(last.content);
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await triggerLiveProactive();
      const normalized = normalizeIncomingState(updated);
      setState(normalized);
      setSplitOpen(true);
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Live proactive workflow trigger failed."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (
    text: string,
    stageHint?: "research" | "plan_review" | "chat"
  ) => {
    if (busy) return;
    if (appMode === "fixture") {
      const { nextState, openSplit } = applyDemoChatTurn(
        state,
        text,
        stageHint
      );
      setState(nextState);
      if (openSplit) setSplitOpen(true);
      setVerificationStatus("complete");
      const last = nextState.messages[nextState.messages.length - 1];
      if (last?.role === "assistant") speakText(last.content);
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    const optimisticUserMsg = {
      id: `msg-user-pending-${Date.now()}`,
      role: "user" as const,
      timestamp: new Date().toISOString(),
      content: text,
    };
    setState((prev) => ({
      ...prev,
      messages: [...prev.messages, optimisticUserMsg],
    }));
    try {
      const updated = await runLiveWorkflow({
        message: text,
        acting_as: state.acting_as,
        stage_hint: stageHint,
        communication_preset: state.communication_profile?.preset,
      });
      const normalized = normalizeIncomingState(updated);
      setState(normalized);
      if (
        stageHint === "plan_review" ||
        normalized.plan_status === "plan_review" ||
        normalized.plan_status === "approved"
      ) {
        setSplitOpen(true);
      }
      setVerificationStatus("complete");
      const last = normalized.messages[normalized.messages.length - 1];
      if (last?.role === "assistant") speakText(last.content);
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Live agent request failed. Check Agent :8082 status."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleBuildPlan = () => {
    handleSendMessage(
      "Yes, please build my step-by-step Workplace Injury Support plan so I can review it before anything is sent.",
      "plan_review"
    );
  };

  const handleChangeCommunicationPreset = async (
    preset: CommunicationPreset
  ) => {
    const currentHandsFree = Boolean(state.communication_profile?.hands_free_mode);
    if (appMode === "fixture") {
      setState((prev) =>
        applyDemoCommunicationProfile(prev, preset, currentHandsFree)
      );
      return;
    }
    setBusy(true);
    setLiveError(null);
    try {
      const updated = await updateLiveCommunicationProfile({
        preset,
        hands_free_mode: currentHandsFree,
      });
      setState(normalizeIncomingState(updated));
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not update communication style."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleHandsFree = async () => {
    const preset: CommunicationPreset =
      state.communication_profile?.preset || "standard_41";
    const nextHandsFree = !state.communication_profile?.hands_free_mode;
    if (nextHandsFree !== voiceReadback) {
      toggleAutoReadback();
    }
    if (appMode === "fixture") {
      setState((prev) =>
        applyDemoCommunicationProfile(prev, preset, nextHandsFree)
      );
      if (nextHandsFree) {
        speak(
          `hands-free-on-${Date.now()}`,
          "Hands-free voice mode is on. You can speak your injury details without typing, and attach a photo of your paperwork anytime.",
          "Hands-free voice mode"
        );
      }
      return;
    }
    setBusy(true);
    setLiveError(null);
    try {
      const updated = await updateLiveCommunicationProfile({
        preset,
        hands_free_mode: nextHandsFree,
      });
      setState(normalizeIncomingState(updated));
      if (nextHandsFree) {
        speak(
          `hands-free-on-${Date.now()}`,
          "Hands-free voice mode is on. You can speak your injury details without typing, and attach a photo of your paperwork anytime.",
          "Hands-free voice mode"
        );
      }
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not update hands-free mode."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadFile = async (file: File, notes = "") => {
    if (appMode === "fixture") {
      setUploadedFiles((prev) => [file.name, ...prev]);
      const now = new Date().toISOString();
      const replyText = notes.trim()
        ? `I received "${file.name}" along with your note ("${notes.trim()}") and added both to your verified profile. Your details are ready to review without re-typing them.`
        : `I received "${file.name}" and added it to your verified profile. Your details are ready to review without re-typing them.`;
      setState((prev) =>
        syncPrimaryCase({
          ...prev,
          messages: [
            ...prev.messages,
            {
              id: `msg-upload-${Date.now()}`,
              role: "user",
              timestamp: now,
              content: notes.trim()
                ? `Uploaded paperwork: ${file.name} - Note: ${notes.trim()}`
                : `Uploaded supporting document: ${file.name}`,
              uploaded_file_name: file.name,
            },
            {
              id: `msg-upload-reply-${Date.now() + 1}`,
              role: "assistant",
              response_type: "chat",
              timestamp: now,
              content: replyText,
            },
          ],
        })
      );
      speakText(replyText);
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await uploadLiveDocument(file, notes);
      setUploadedFiles((prev) => [file.name, ...prev]);
      const normalized = normalizeIncomingState(updated);
      setState(normalized);
      setVerificationStatus("complete");
      const last = normalized.messages[normalized.messages.length - 1];
      if (last?.role === "assistant") speakText(last.content);
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Document upload failed."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleConsentDecision = async (
    decision: "approve" | "revoke",
    caseId?: string
  ) => {
    if (appMode === "fixture") {
      const next = applyDemoConsentApproval(state, decision);
      setState(next);
      setVerificationStatus("complete");
      if (decision === "approve") {
        try {
          const ts = new Date().toISOString();
          window.localStorage.setItem(SAVED_RECEIPT_KEY, ts);
          setSavedReceiptTimestamp(ts);
        } catch {
          // Ignore storage quota errors
        }
      }
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await approveLiveConsent({
        decision,
        case_id: caseId || state.active_case_id,
      });
      setState(normalizeIncomingState(updated));
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Approval submission failed."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAppointment = async (
    stepId: string,
    slot: AppointmentOption,
    appointmentType: "in_person" | "specialist_call"
  ) => {
    if (appMode === "fixture") {
      const next = applyDemoAppointmentBooking(
        state,
        stepId,
        slot,
        appointmentType
      );
      setState(next);
      setAppointmentModalStep(null);
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await bookLiveAppointment(
        buildAppointmentPayload(stepId, slot, appointmentType)
      );
      setState(normalizeIncomingState(updated));
      setAppointmentModalStep(null);
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Appointment booking failed."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleChoosePaperMail = async (stepId: string, formCode: string) => {
    if (appMode === "fixture") {
      const next = applyDemoPaperFormMail(state, stepId);
      setState(next);
      setPaperFormModalStep(null);
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await selectLivePaperForm({
        step_id: stepId,
        form_code: formCode,
      });
      setState(normalizeIncomingState(updated));
      setPaperFormModalStep(null);
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not save paper mail preference."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleResolveConflict = async (
    conflictId: string,
    selectedValue: string
  ) => {
    if (appMode === "fixture") {
      setState((prev) =>
        applyDemoConflictResolve(prev, conflictId, selectedValue)
      );
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await resolveLiveConflict({
        conflict_id: conflictId,
        selected_value: selectedValue,
      });
      setState(normalizeIncomingState(updated));
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Could not resolve record conflict."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeDelegateAccess = async () => {
    if (appMode === "fixture") {
      setState((prev) => applyDemoRevokeDelegateAccess(prev));
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await revokeLiveDelegateAccess();
      setState(normalizeIncomingState(updated));
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not revoke family delegate access."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleServiceConnection = async (
    serviceId: string,
    action: "connect" | "disconnect"
  ) => {
    if (appMode === "fixture") {
      setState((prev) =>
        applyDemoToggleServiceConnection(prev, serviceId, action)
      );
      return;
    }

    setBusy(true);
    setLiveError(null);
    setVerificationStatus("streaming");
    try {
      const updated = await toggleLiveServiceConnection({
        service_id: serviceId,
        action,
      });
      setState(normalizeIncomingState(updated));
      setVerificationStatus("complete");
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : "Could not update service connection."
      );
      setVerificationStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOfflineReceipt = () => {
    const ts = new Date().toISOString();
    try {
      window.localStorage.setItem(SAVED_RECEIPT_KEY, ts);
      window.localStorage.setItem(
        "alberta_direct_receipt_snapshot_v1",
        JSON.stringify({
          saved_at: ts,
          session_id: state.session_id,
          receipts: state.audit_receipts,
          qr_pass: state.qr_express_pass,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    setSavedReceiptTimestamp(ts);
  };

  const handleOpenInHomeChat = (_caseItem: ActiveCase) => {
    setActiveView("home");
    setSplitOpen(true);
  };

  const unresolvedConflictCount = state.conflicts.filter(
    (c) => !c.resolved
  ).length;
  const connectedServiceCount = (state.connected_services || []).filter(
    (s) => s.status === "connected"
  ).length;

  return (
    <div className="min-h-screen flex flex-col max-w-full overflow-x-hidden bg-light-background text-light-on-surface">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        activeCaseCount={state.active_cases.length}
        connectedServiceCount={connectedServiceCount}
        unresolvedConflictCount={unresolvedConflictCount}
        language={language}
        onToggleLanguage={() =>
          setLanguage((prev) => (prev === "en" ? "fr" : "en"))
        }
        voiceReadback={voiceReadback}
        onToggleVoiceReadback={toggleAutoReadback}
        onReadPage={handleReadPage}
        appMode={appMode}
        onSelectMode={handleSelectMode}
        health={health}
        onOpenAuditDrawer={() => {
          setFocusedAuditStep(null);
          setAuditOpen(true);
        }}
        onResetDemo={handleResetDemo}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === "light" ? "dark" : "light"))
        }
      />

      {/* Live Mode Explicit Error Banner + Sync Now Control */}
      {appMode === "live" && (
        <div className="no-print max-w-[1440px] mx-auto w-full px-4 sm:px-6 pt-3">
          {liveError ? (
            <div
              role="alert"
              className="rounded-md p-3.5 bg-light-error-container border border-light-error text-light-on-error-container flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-bold">Live Mode connection issue</div>
                  <div>{liveError}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={syncLiveNow}
                  className="civic-btn civic-btn--primary text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMode("fixture")}
                  className="civic-btn civic-btn--ghost text-xs"
                >
                  Switch to Demo
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded bg-emerald-tint text-on-emerald-tint text-xs">
              <span>
                Connected to Live Mode (Backend :8000
                {health?.adk_reachable ? " and Live Agent :8082" : ""}).
              </span>
              <button
                type="button"
                onClick={syncLiveNow}
                className="inline-flex items-center gap-1 font-semibold underline bg-transparent border-0 text-on-emerald-tint cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Sync now</span>
              </button>
            </div>
          )}
        </div>
      )}

      <main
        id="main-content"
        className="flex-1 max-w-[1440px] mx-auto w-full px-4 sm:px-6 py-5"
      >
        {activeView === "home" && (
          <HomeWorkspace
            state={state}
            splitOpen={splitOpen}
            onSetSplitOpen={setSplitOpen}
            language={language}
            theme={theme}
            busy={busy}
            verificationStatus={verificationStatus}
            uploadedFiles={uploadedFiles}
            savedReceiptTimestamp={savedReceiptTimestamp}
            onToggleActingAs={handleToggleActingAs}
            onChangeCommunicationPreset={handleChangeCommunicationPreset}
            onToggleHandsFree={handleToggleHandsFree}
            onProactiveLaunch={handleProactiveLaunch}
            onSendMessage={handleSendMessage}
            onBuildPlan={handleBuildPlan}
            onUploadFile={handleUploadFile}
            onApproveConsent={() => handleConsentDecision("approve")}
            onRevokeConsent={() => handleConsentDecision("revoke")}
            onOpenAppointment={(step) => setAppointmentModalStep(step)}
            onOpenPaperForm={(step) => setPaperFormModalStep(step)}
            onInspectAudit={(step) => {
              setFocusedAuditStep(step);
              setAuditOpen(true);
            }}
            onSaveOfflineReceipt={handleSaveOfflineReceipt}
          />
        )}

        {activeView === "active_cases" && (
          <ActiveCasesView
            state={state}
            busy={busy}
            onApproveCaseConsent={(caseId) =>
              handleConsentDecision("approve", caseId)
            }
            onRevokeCaseConsent={(caseId) =>
              handleConsentDecision("revoke", caseId)
            }
            onOpenAppointment={(step) => setAppointmentModalStep(step)}
            onOpenPaperForm={(step) => setPaperFormModalStep(step)}
            onInspectAudit={(step) => {
              setFocusedAuditStep(step);
              setAuditOpen(true);
            }}
            onOpenInHomeChat={handleOpenInHomeChat}
          />
        )}

        {activeView === "services" && (
          <ConnectedServicesView
            state={state}
            busy={busy}
            onToggleService={handleToggleServiceConnection}
          />
        )}

        {activeView === "conflicts" && (
          <ConflictsView
            state={state}
            busy={busy}
            onResolveConflict={handleResolveConflict}
            onRevokeDelegateAccess={handleRevokeDelegateAccess}
          />
        )}
      </main>

      <GoaFooter theme={theme} />

      <AuditDrawer
        open={auditOpen}
        state={state}
        focusedStep={focusedAuditStep}
        onClose={() => setAuditOpen(false)}
      />

      <AppointmentModal
        step={appointmentModalStep}
        busy={busy}
        onClose={() => setAppointmentModalStep(null)}
        onConfirm={handleConfirmAppointment}
      />

      <PaperFormModal
        step={paperFormModalStep}
        busy={busy}
        onClose={() => setPaperFormModalStep(null)}
        onChoosePaperMail={handleChoosePaperMail}
      />

      <VoicePlaybackBar />
    </div>
  );
}

export default App;
