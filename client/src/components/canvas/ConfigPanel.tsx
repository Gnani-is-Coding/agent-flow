import { CATEGORY_LABELS, getCatalogEntry } from "@/lib/nodeCatalog/catalog";
import type { ConfigField, ConfigValue } from "@/lib/nodeCatalog/types";
import useWorkflowStore from "@/store/workflowStore";

const INPUT_CLASS =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100";

interface FieldInputProps {
    field: ConfigField;
    id: string;
    value: ConfigValue;
    onChange: (value: ConfigValue) => void;
}

function FieldInput({ field, id, value, onChange }: FieldInputProps) {
    if (field.type === "textarea") {
        return (
            <textarea
                id={id}
                rows={4}
                value={value}
                placeholder={field.placeholder}
                onChange={(e) => onChange(e.target.value)}
                className={INPUT_CLASS}
            />
        );
    }
    if (field.type === "select") {
        return (
            <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={INPUT_CLASS}>
                {field.options?.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </select>
        );
    }
    return (
        <input
            id={id}
            type={field.type}
            value={value}
            placeholder={field.placeholder}
            onChange={(e) => {
                const raw = e.target.value;
                onChange(field.type === "number" && raw !== "" ? Number(raw) : raw);
            }}
            className={INPUT_CLASS}
        />
    );
}

export default function ConfigPanel() {
    const node = useWorkflowStore((s) => s.nodes.find((n) => n.selected));
    const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
    const entry = node ? getCatalogEntry(node.data.kind) : undefined;

    return (
        <aside className="flex h-full w-80 shrink-0 flex-col overflow-y-auto border-l border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            {!node || !entry ? (
                <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-neutral-500">
                    Select a node to edit its settings
                </div>
            ) : (
                <>
                    <header className="border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
                        <p className="text-xs uppercase tracking-wide text-neutral-500">{CATEGORY_LABELS[entry.category]}</p>
                        <h2 className="font-semibold text-neutral-900 dark:text-neutral-100">{node.data.label}</h2>
                        <p className="text-xs text-neutral-500">{entry.description}</p>
                    </header>

                    <form className="flex flex-col gap-4 p-4" onSubmit={(e) => e.preventDefault()}>
                        {entry.fields.length === 0 && <p className="text-sm text-neutral-500">This node has no settings.</p>}
                        {entry.fields.map((field) => {
                            const id = `${node.id}-${field.key}`;
                            return (
                                <div key={field.key} className="space-y-1.5">
                                    <label htmlFor={id} className="block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                                        {field.label}
                                        {field.required && <span className="text-red-500"> *</span>}
                                    </label>
                                    <FieldInput
                                        field={field}
                                        id={id}
                                        value={node.data.config[field.key] ?? field.defaultValue ?? ""}
                                        onChange={(value) => updateNodeConfig(node.id, field.key, value)}
                                    />
                                </div>
                            );
                        })}
                    </form>
                </>
            )}
        </aside>
    );
}
