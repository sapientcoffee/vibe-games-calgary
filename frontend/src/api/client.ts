import type {
  AppointmentOption,
  CommunicationPreset,
  HealthStatus,
  WorkflowState,
} from "../types/workflow";

const BACKEND_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_BACKEND_URL || "http://127.0.0.1:8000";

async function requestJson<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const url = `${BACKEND_BASE}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options?.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(options?.headers || {}),
      },
    });
  } catch (err) {
    throw new Error(
      `Cannot reach backend service at ${BACKEND_BASE}. Ensure the FastAPI backend on port 8000 is running, or switch to Demo mode.`
    );
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { detail: text };
    }
  }

  if (!response.ok) {
    const detail =
      typeof parsed === "object" && parsed !== null
        ? (parsed as { detail?: string; error?: string; message?: string })
            .detail ||
          (parsed as { error?: string }).error ||
          (parsed as { message?: string }).message ||
          `HTTP ${response.status}`
        : `HTTP ${response.status}`;
    throw new Error(`Live service error (${response.status}): ${detail}`);
  }

  return parsed as T;
}

export async function fetchHealth(): Promise<HealthStatus> {
  return requestJson<HealthStatus>("/api/health");
}

export async function fetchWorkflowState(): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/workflow-state");
}

export async function runLiveWorkflow(payload: {
  message: string;
  acting_as?: string;
  stage_hint?: "research" | "plan_review" | "execution" | "chat";
  communication_preset?: CommunicationPreset;
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/workflow/run", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateLiveCommunicationProfile(payload: {
  preset: CommunicationPreset;
  hands_free_mode?: boolean;
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/profile/communication", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function triggerLiveProactive(): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/webhook/proactive-trigger", {
    method: "POST",
    body: JSON.stringify({
      source: "emergency_department_intake",
      event_type: "workplace_injury_detected",
    }),
  });
}

export async function approveLiveConsent(payload: {
  decision: "approve" | "revoke";
  case_id?: string;
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/consent/approve", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function bookLiveAppointment(payload: {
  step_id: string;
  slot_id: string;
  appointment_type: "in_person" | "specialist_call";
  clinic_name: string;
  address: string;
  date: string;
  time: string;
  provider: string;
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/appointments/book", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function selectLivePaperForm(payload: {
  step_id: string;
  form_code: string;
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/paper-form/select", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function resolveLiveConflict(payload: {
  conflict_id: string;
  selected_value: string;
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/conflicts/resolve", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function revokeLiveDelegateAccess(): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/delegate/revoke", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function toggleLiveServiceConnection(payload: {
  service_id: string;
  action: "connect" | "disconnect";
}): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/services/toggle", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function uploadLiveDocument(
  file: File,
  notes = ""
): Promise<WorkflowState> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  if (notes.trim()) {
    formData.append("notes", notes.trim());
  }
  const resp = await requestJson<{ state?: WorkflowState } | WorkflowState>(
    "/workflow/upload",
    {
      method: "POST",
      body: formData,
    }
  );
  if (resp && typeof resp === "object" && "state" in resp && resp.state) {
    return resp.state;
  }
  return resp as WorkflowState;
}

export async function resetLiveWorkflow(): Promise<WorkflowState> {
  return requestJson<WorkflowState>("/reset", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function buildAppointmentPayload(
  stepId: string,
  slot: AppointmentOption,
  appointmentType: "in_person" | "specialist_call"
) {
  return {
    step_id: stepId,
    slot_id: slot.id,
    appointment_type: appointmentType,
    clinic_name: slot.clinic_name,
    address: slot.address,
    date: slot.date,
    time: slot.time,
    provider: slot.provider,
  };
}
