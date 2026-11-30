import { CATEGORY_LABELS, CATEGORY_ORDER, NODE_CATALOG, type NodeKind } from "@/lib/nodeCatalog/catalog";
import { DragEvent } from "react";

const catalogKinds = Object.keys(NODE_CATALOG) as NodeKind[];

export default function Palette() {

    const handleDragStart = (e: DragEvent<HTMLLIElement>, kind: NodeKind) => {
        e.dataTransfer?.setData("application/agentflow", kind)
    }
    return (
        <aside className="h-full w-64 shrink-0 overflow-y-auto border-r border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="mb-3 text-sm font-semibold text-neutral-900 dark:text-neutral-100">Nodes</h2>

            {CATEGORY_ORDER.map((category) => (
                <section key={category} className="mb-4">
                    <h3 className="mb-2 text-xs uppercase tracking-wide text-neutral-500">{CATEGORY_LABELS[category]}</h3>
                    <ul className="flex flex-col gap-2">
                        {catalogKinds
                            .filter((kind) => NODE_CATALOG[kind].category === category)
                            .map((kind) => (
                                <li
                                    key={kind}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, kind)}
                                    className="cursor-grab rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm hover:border-indigo-400 active:cursor-grabbing dark:border-neutral-700 dark:bg-neutral-900"
                                >
                                    <p className="font-medium text-neutral-900 dark:text-neutral-100">{NODE_CATALOG[kind].label}</p>
                                    <p className="truncate text-xs text-neutral-500">{NODE_CATALOG[kind].description}</p>
                                </li>
                            ))}
                    </ul>
                </section>
            ))}
        </aside>
    );
}
