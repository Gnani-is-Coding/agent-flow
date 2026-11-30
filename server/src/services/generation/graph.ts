import { NODE_CATALOG, type CatalogEntry, type ConfigValue, type GeneratedGraph, type NodeKind, type WorkflowEdge, type WorkflowNode } from "@agentflow/shared"
import { HttpError } from "../../helpers/errorHelpers.js"
import { validateGraph } from "../../helpers/validateGraph.js"

export interface DraftNode {
    id: string
    kind: NodeKind
    config?: Record<string, ConfigValue>
}

export interface DraftEdge {
    source: string
    target: string
}

export type Graph = Pick<GeneratedGraph, "nodes" | "edges">

const NODE_SPACING_X = 260
const NODE_SPACING_Y = 120

function configFor(entry: CatalogEntry, given: Record<string, ConfigValue> = {}): Record<string, ConfigValue> {
    return Object.fromEntries(
        entry.fields.flatMap(({ key, defaultValue }) => {
            const value = given[key] ?? defaultValue
            return value === undefined ? [] : [[key, value]]
        }),
    )
}

function toNode({ id, kind, config }: DraftNode): WorkflowNode {
    const entry: CatalogEntry = NODE_CATALOG[kind]
    return { id, type: entry.category, position: { x: 0, y: 0 }, data: { kind, label: entry.label, config: configFor(entry, config) } }
}

// column = longest path from a node with no incoming edge; safe only after the cycle check
function columnsOf(nodes: readonly WorkflowNode[], edges: readonly WorkflowEdge[]): Map<string, number> {
    const columns = new Map<string, number>()
    const columnOf = (id: string): number => {
        const known = columns.get(id)
        if (known !== undefined) return known
        const parents = edges.filter((edge) => edge.target === id).map((edge) => columnOf(edge.source))
        const column = parents.length === 0 ? 0 : Math.max(...parents) + 1
        columns.set(id, column)
        return column
    }
    for (const { id } of nodes) columnOf(id)
    return columns
}

function layout(nodes: readonly WorkflowNode[], edges: readonly WorkflowEdge[]): WorkflowNode[] {
    const columns = columnsOf(nodes, edges)
    const rows = new Map<number, number>()
    return nodes.map((node) => {
        const column = columns.get(node.id) ?? 0
        const row = rows.get(column) ?? 0
        rows.set(column, row + 1)
        return { ...node, position: { x: column * NODE_SPACING_X, y: row * NODE_SPACING_Y } }
    })
}

export function toGraph(draftNodes: readonly DraftNode[], draftEdges: readonly DraftEdge[]): Graph {
    const nodes = draftNodes.map(toNode)
    if (new Set(nodes.map((node) => node.id)).size !== nodes.length) throw new HttpError(400, "Node ids must be unique")

    const edges = draftEdges.map(({ source, target }): WorkflowEdge => ({ id: `${source}-${target}`, source, target }))
    validateGraph(nodes, edges)
    return { nodes: layout(nodes, edges), edges }
}
