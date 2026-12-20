import type { GenerationSource } from "@agentflow/shared";
import { Button } from "@/components/Button";

interface WorkflowToolbarProps {
  source: GenerationSource;
  nodeCount: number;
  saving: boolean;
  disabled: boolean;
  onRegenerate: () => void;
  onSave: () => void;
}

const SOURCE_LABELS: Record<GenerationSource, string> = {
  rules: "Keyword rules",
  openrouter: "AI (OpenRouter)",
  gemini: "AI (Gemini)",
};

export function WorkflowToolbar({ source, nodeCount, saving, disabled, onRegenerate, onSave }: WorkflowToolbarProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {SOURCE_LABELS[source]}
          </span>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">{nodeCount} nodes</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={onRegenerate}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Regenerate
          </button>
          <div>
            <Button type="button" loading={saving} disabled={disabled} onClick={onSave}>
              Save & open editor
            </Button>
          </div>
        </div>
      </div>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        Node settings are filled in the editor. Connect Discord on the Integrations page.
        {source === "rules" && " Add AI keys on the server for smarter results."}
      </p>
    </div>
  );
}
