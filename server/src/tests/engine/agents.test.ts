import { describe, expect, it, vi } from "vitest"
import { EXECUTION_EVENTS, type WorkflowNode } from "@agentflow/shared"
import { execute, type HandlerMap } from "../../engine/agents/executionAgent.js"
import { levelFor } from "../../engine/agents/monitoringAgent.js"
import { AgentError, BASE_DELAY_MS, MAX_RETRIES, classifyError, decide } from "../../engine/agents/recoveryAgent.js"
import { missingFields, validate } from "../../engine/agents/validationAgent.js"
import { handlers } from "../../engine/handlers.js"

const httpNode = (config: WorkflowNode["data"]["config"]): WorkflowNode => ({
    id: "H",
    type: "action",
    position: { x: 0, y: 0 },
    data: { kind: "httpRequest", label: "Fetch", config },
})

describe("validation agent", () => {
    it("passes when required fields are filled", () => {
        expect(() => validate(httpNode({ url: "https://x" }))).not.toThrow()
    })

    it("lists empty required fields", () => {
        expect(missingFields(httpNode({ url: "" }))).toEqual(["url"])
    })

    it("throws MISSING_FIELDS", () => {
        expect(() => validate(httpNode({}))).toThrow(expect.objectContaining({ kind: "MISSING_FIELDS" }))
    })
})

describe("execution agent", () => {
    it("calls the handler for the node kind with its config, input and run context", async () => {
        const httpRequest = vi.fn().mockResolvedValue({ ok: true })
        const handlerMap: HandlerMap = { ...handlers, httpRequest }

        expect(await execute(httpNode({ url: "https://x" }), { a: 1 }, { userId: "u1" }, handlerMap)).toEqual({ ok: true })
        expect(httpRequest).toHaveBeenCalledWith({ url: "https://x" }, { a: 1 }, { userId: "u1" })
    })
})

describe("recovery agent", () => {
    it("treats a thrown non-object as API_FAILURE", () => {
        expect(classifyError("boom")).toBe("API_FAILURE")
    })

    it("retries a dropped connection as TRANSIENT", () => {
        expect(classifyError({ code: "ECONNRESET" })).toBe("TRANSIENT")
    })

    it("stops on bad input (400) as MISSING_FIELDS", () => {
        expect(classifyError({ status: 400 })).toBe("MISSING_FIELDS")
    })

    it("escalates non-retryable errors immediately", () => {
        expect(decide("AUTH_EXPIRED", 0)).toEqual({ action: "escalate" })
        expect(decide("MISSING_FIELDS", 0)).toEqual({ action: "escalate" })
    })

    it("escalates once retries run out", () => {
        expect(decide("TRANSIENT", MAX_RETRIES)).toEqual({ action: "escalate" })
    })

    it("doubles the delay each attempt", () => {
        const noJitter = (): number => 0
        expect(decide("RATE_LIMIT", 0, noJitter)).toEqual({ action: "retry_with_backoff", delayMs: BASE_DELAY_MS })
        expect(decide("RATE_LIMIT", 2, noJitter)).toEqual({ action: "retry_with_backoff", delayMs: BASE_DELAY_MS * 4 })
    })

    it("adds at most one extra delay of jitter", () => {
        const decision = decide("TRANSIENT", 1, () => 0.999)
        const delayMs = decision.action === "retry_with_backoff" ? decision.delayMs : 0
        expect(delayMs).toBeGreaterThan(BASE_DELAY_MS * 2)
        expect(delayMs).toBeLessThan(BASE_DELAY_MS * 4)
    })

    it("keeps AgentError kind through classification", () => {
        expect(new AgentError("RATE_LIMIT", "slow down").kind).toBe("RATE_LIMIT")
    })
})

describe("monitoring agent", () => {
    it("gives every event a level", () => {
        for (const event of EXECUTION_EVENTS) expect(levelFor(event)).toBeTypeOf("string")
    })

    it("marks escalations as errors and retries as warnings", () => {
        expect(levelFor("ESCALATED")).toBe("ERROR")
        expect(levelFor("NODE_RETRYING")).toBe("WARNING")
    })
})
