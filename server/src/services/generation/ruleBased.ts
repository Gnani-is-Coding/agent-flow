import type { GeneratedGraph, NodeKind } from "@agentflow/shared"
import { toGraph, type DraftNode, type Graph } from "./graph.js"

type Step = Omit<DraftNode, "id">

interface ActionRule {
    pattern: RegExp
    kind: NodeKind
}

const DEFAULT_HOUR = 9
const LAST_HOUR = 23

const INVOICE_PATTERN = /\binvoice/
const SCHEDULE_PATTERN = /\bevery (day|morning|evening|night|hour|week)\b|\b(daily|weekly|hourly|scheduled?|cron)\b/
const WEBHOOK_PATTERN = /\bwebhook\b|\bwhen\b.*\b(received|called|arrives)\b/
const HOUR_PATTERN = /\bat (\d{1,2})\s*(am|pm)?\b/

// order is the run order: get, think, check, wait, tell
const ACTION_RULES: readonly ActionRule[] = [
    { pattern: /\b(api|http|fetch|request)\b/, kind: "httpRequest" },
    { pattern: /\b(summari[sz]e|classify|extract|ai|llm)\b/, kind: "llmPrompt" },
    { pattern: /\b(if|only when|unless)\b/, kind: "condition" },
    { pattern: /\b(wait|delay)\b/, kind: "delay" },
    { pattern: /\b(discord|notify|alert|message)\b/, kind: "discordMessage" },
]

const DEFAULT_ACTIONS: readonly Step[] = [{ kind: "discordMessage" }]

const INVOICE_STEPS: readonly Step[] = [
    { kind: "webhookTrigger", config: { path: "/invoices" } },
    { kind: "llmPrompt", config: { prompt: "Extract the vendor and the total amount from this invoice." } },
    { kind: "condition", config: { expression: "input.amount > 1000" } },
    { kind: "discordMessage", config: { message: "An invoice needs approval." } },
]

const nodeId = (index: number): string => `node-${index + 1}`

function chain(steps: readonly Step[]): Graph {
    const nodes = steps.map((step, index): DraftNode => ({ ...step, id: nodeId(index) }))
    const edges = nodes.slice(1).map((node, index) => ({ source: nodeId(index), target: node.id }))
    return toGraph(nodes, edges)
}

function cronFor(text: string): string {
    const [, digits, meridiem] = HOUR_PATTERN.exec(text) ?? []
    const raw = digits === undefined ? DEFAULT_HOUR : Number(digits)
    const hour = meridiem ? (raw % 12) + (meridiem === "pm" ? 12 : 0) : raw
    return `0 ${hour <= LAST_HOUR ? hour : DEFAULT_HOUR} * * *`
}

function pickTrigger(text: string): Step {
    if (SCHEDULE_PATTERN.test(text)) return { kind: "scheduleTrigger", config: { cron: cronFor(text) } }
    if (WEBHOOK_PATTERN.test(text)) return { kind: "webhookTrigger" }
    return { kind: "manualTrigger" }
}

function pickSteps(text: string): readonly Step[] {
    if (INVOICE_PATTERN.test(text)) return INVOICE_STEPS
    const actions = ACTION_RULES.filter(({ pattern }) => pattern.test(text)).map(({ kind }): Step => ({ kind }))
    return [pickTrigger(text), ...(actions.length > 0 ? actions : DEFAULT_ACTIONS)]
}

// ponytail: keyword guesses in a fixed action order; the LLM generators cover what this gets wrong
export function buildFromRules(prompt: string): GeneratedGraph {
    const text = prompt.trim().toLowerCase().replace(/\s+/g, " ")
    return { ...chain(pickSteps(text)), source: "rules" }
}
