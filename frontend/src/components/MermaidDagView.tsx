import React, { useEffect, useId, useState } from "react";
import mermaid from "mermaid";
import type { ThemeMode, WorkflowStep } from "../types/workflow";

interface MermaidDagViewProps {
  steps: WorkflowStep[];
  theme: ThemeMode;
}

function buildMermaidSource(steps: WorkflowStep[]): string {
  const lines: string[] = ["flowchart LR"];
  for (const step of steps) {
    const safeId = step.id.replace(/[^a-zA-Z0-9_]/g, "_");
    const shortAgency = step.agency.replace(/"/g, "'").slice(0, 34);
    const statusLabel =
      step.status === "completed"
        ? "Done"
        : step.status === "paper_mail_selected"
        ? "Paper Mail"
        : step.execution_mode === "manual_in_person"
        ? "In-Person"
        : "Needs Approval";
    lines.push(
      `  ${safeId}["Wave ${step.wave}: ${shortAgency} (${statusLabel})"]`
    );
  }
  for (const step of steps) {
    const toId = step.id.replace(/[^a-zA-Z0-9_]/g, "_");
    for (const dep of step.depends_on || []) {
      const fromId = dep.replace(/[^a-zA-Z0-9_]/g, "_");
      lines.push(`  ${fromId} --> ${toId}`);
    }
  }
  return lines.join("\n");
}

export const MermaidDagView: React.FC<MermaidDagViewProps> = ({
  steps,
  theme,
}) => {
  const uniqueId = useId().replace(/:/g, "");
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const definition = buildMermaidSource(steps);
    try {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: theme === "dark" ? "dark" : "default",
      });
      mermaid
        .render(`dag_${uniqueId}`, definition)
        .then((result) => {
          if (active) {
            setSvgMarkup(result.svg);
            setErrorText(null);
          }
        })
        .catch(() => {
          if (active) {
            setErrorText("Step dependency diagram could not be rendered.");
          }
        });
    } catch {
      if (active) {
        setErrorText("Step dependency diagram could not be rendered.");
      }
    }
    return () => {
      active = false;
    };
  }, [steps, theme, uniqueId]);

  if (errorText) {
    return (
      <p className="text-xs text-light-on-surface-variant p-3 bg-light-surface-dim rounded">
        {errorText}
      </p>
    );
  }

  return (
    <div
      className="w-full overflow-x-auto rounded border border-border-subtle bg-light-surface p-3"
      aria-label="Workflow step dependency diagram"
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};
