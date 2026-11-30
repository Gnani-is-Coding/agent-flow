import type { ApiSuccess, GeneratedGraph, WorkflowRecord } from "@agentflow/shared";
import { useRouter } from "next/router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { FormError } from "@/components/FormError";
import { GraphPreviewPanel } from "@/components/builder/GraphPreviewPanel";
import { PromptInputPanel } from "@/components/builder/PromptInputPanel";
import { WorkflowToolbar } from "@/components/builder/WorkflowToolbar";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";

const WORKFLOWS_API = "/workflows";
const NAME_LENGTH = 60;

interface Generated {
  graph: GeneratedGraph;
  prompt: string;
  // remounts the preview so it re-fits a regenerated graph
  version: number;
}

function BuilderContent() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [generated, setGenerated] = useState<Generated | null>(null);
  const { request: generate, isLoading: isGenerating, error: generateError } = useApi<ApiSuccess<GeneratedGraph>>(
    `${WORKFLOWS_API}/generate`,
    "post",
  );
  const { request: createWorkflow, isLoading: isSaving, error: saveError } = useApi<ApiSuccess<{ workflow: WorkflowRecord }>>(
    WORKFLOWS_API,
    "post",
  );

  const handleGenerate = async (): Promise<void> => {
    const res = await generate({ prompt });
    if (res) setGenerated((previous) => ({ graph: res.data, prompt, version: (previous?.version ?? 0) + 1 }));
  };

  const handleSave = async (): Promise<void> => {
    if (!generated) return;
    const { graph } = generated;
    const res = await createWorkflow({
      name: generated.prompt.trim().slice(0, NAME_LENGTH),
      trigger: {},
      nodes: graph.nodes,
      edges: graph.edges,
    });
    if (res) await router.push(`${ROUTES.workflows}/${res.data.workflow.id}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <PromptInputPanel prompt={prompt} loading={isGenerating} onChange={setPrompt} onGenerate={handleGenerate} />
      <section className="flex min-w-0 flex-col gap-4">
        <FormError message={generateError ?? saveError} />
        {generated && (
          <WorkflowToolbar
            source={generated.graph.source}
            nodeCount={generated.graph.nodes.length}
            saving={isSaving}
            disabled={isGenerating || isSaving}
            onRegenerate={handleGenerate}
            onSave={handleSave}
          />
        )}
        <GraphPreviewPanel
          key={generated?.version ?? 0}
          nodes={generated?.graph.nodes ?? []}
          edges={generated?.graph.edges ?? []}
        />
      </section>
    </div>
  );
}

export default function BuilderPage() {
  return (
    <AuthGuard>
      <AppShell title="AI builder">
        <BuilderContent />
      </AppShell>
    </AuthGuard>
  );
}
