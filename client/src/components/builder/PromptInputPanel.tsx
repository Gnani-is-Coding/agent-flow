import { generateWorkflowSchema, MAX_PROMPT_LENGTH } from "@agentflow/shared";
import { Button } from "@/components/Button";

interface PromptInputPanelProps {
  prompt: string;
  loading: boolean;
  onChange: (prompt: string) => void;
  onGenerate: () => void;
}

const PROMPT_ID = "builder-prompt";

const EXAMPLES = [
  "post to Discord every morning at 9",
  "when a webhook is received, call the API and notify me",
  "route invoices",
] as const;

export function PromptInputPanel({ prompt, loading, onChange, onGenerate }: PromptInputPanelProps) {
  const isValid = generateWorkflowSchema.safeParse({ prompt }).success;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
      <label htmlFor={PROMPT_ID} className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
        Describe your automation
      </label>
      <textarea
        id={PROMPT_ID}
        value={prompt}
        maxLength={MAX_PROMPT_LENGTH}
        rows={6}
        placeholder="Post to Discord every morning at 9"
        onChange={(e) => onChange(e.target.value)}
        className="w-full resize-y rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm text-neutral-900 outline-none focus:border-indigo-500 dark:border-neutral-700 dark:text-neutral-100"
      />
      <p className="text-right text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
        {prompt.length} / {MAX_PROMPT_LENGTH}
      </p>
      <Button type="button" loading={loading} disabled={!isValid} onClick={onGenerate}>
        {loading ? "Generating…" : "Generate"}
      </Button>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onChange(example)}
            className="rounded-full border border-neutral-300 px-3 py-1 text-left text-xs text-neutral-600 transition hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            {example}
          </button>
        ))}
      </div>
    </section>
  );
}
