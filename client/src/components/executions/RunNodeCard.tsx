import { Handle, Position, type Node, type NodeProps, type NodeTypes } from "@xyflow/react";
import { getCatalogEntry, type NodeCategory, type NodeRunInfo, type NodeRunState, type WorkflowNode } from "@agentflow/shared";

// type alias, not interface: React Flow's node data must satisfy Record<string, unknown>
export type RunNodeData = {
  label: string;
  kind: WorkflowNode["data"]["kind"];
  category: NodeCategory;
  run: NodeRunInfo;
};

export type RunFlowNode = Node<RunNodeData, "run">;

const CATEGORY_BORDERS: Record<NodeCategory, string> = {
  trigger: "border-l-emerald-500",
  action: "border-l-indigo-500",
  ai: "border-l-fuchsia-500",
  logic: "border-l-amber-500",
};

const CARD_STATES: Record<NodeRunState, string> = {
  waiting: "",
  running: "ring-2 ring-indigo-500 animate-pulse",
  retrying: "ring-2 ring-amber-500",
  done: "",
  failed: "ring-2 ring-red-500",
  skipped: "opacity-50",
};

const BADGE_STYLES: Record<NodeRunState, string> = {
  waiting: "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400",
  running: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  retrying: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  failed: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  skipped: "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-500",
};

function badgeText(run: NodeRunInfo): string {
  if (run.state === "retrying") return `retrying · attempt ${run.attempts}`;
  return run.state;
}

function StateBadge({ run }: { run: NodeRunInfo }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${BADGE_STYLES[run.state]}`}>
      {run.state === "done" && (
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3 w-3" fill="currentColor">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M16.7 5.3a1 1 0 0 1 0 1.4l-7 7a1 1 0 0 1-1.4 0l-3-3a1 1 0 1 1 1.4-1.4L9 11.6l6.3-6.3a1 1 0 0 1 1.4 0Z"
          />
        </svg>
      )}
      {badgeText(run)}
    </span>
  );
}

export function RunNodeCard({ data, selected }: NodeProps<RunFlowNode>) {
  const entry = getCatalogEntry(data.kind);

  return (
    <div
      className={`w-52 rounded-lg border border-l-4 border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm dark:border-neutral-700 dark:bg-neutral-900 ${CATEGORY_BORDERS[data.category]} ${CARD_STATES[data.run.state]} ${selected ? "shadow-md" : ""}`}
    >
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-wide text-neutral-500">{data.category}</p>
        <StateBadge run={data.run} />
      </div>
      <p className="font-medium text-neutral-900 dark:text-neutral-100">{data.label}</p>
      {entry && <p className="truncate text-xs text-neutral-500">{entry.description}</p>}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

export const runNodeTypes = {
  run: RunNodeCard,
} satisfies NodeTypes;
