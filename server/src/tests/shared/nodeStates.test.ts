import { describe, expect, it } from "vitest"
import { nodeStates, planOrder, type ExecutionStatus } from "@agentflow/shared"

type Log = Parameters<typeof nodeStates>[1][number]

const log = (nodeId: string | null, eventType: string, extra: Partial<Log> = {}): Log => ({
    nodeId,
    eventType,
    message: "",
    metadata: null,
    ...extra,
})

const ORDER = ["A", "B", "C"]

describe("nodeStates", () => {
    it("marks a completed node done with its output", () => {
        const states = nodeStates(ORDER, [log("A", "NODE_COMPLETED", { metadata: { ok: 1 } })], "RUNNING")
        expect(states.A).toEqual({ state: "done", attempts: 1, output: { ok: 1 } })
    })

    it("marks the first unfinished node running while the run is RUNNING and the rest waiting", () => {
        const states = nodeStates(ORDER, [log("A", "NODE_COMPLETED")], "RUNNING")
        expect(states.B).toEqual({ state: "running", attempts: 1 })
        expect(states.C).toEqual({ state: "waiting", attempts: 0 })
    })

    it("marks the active node retrying when the run is RETRYING", () => {
        const states = nodeStates(ORDER, [log("A", "NODE_COMPLETED"), log("B", "NODE_RETRYING")], "RETRYING")
        expect(states.B).toEqual({ state: "retrying", attempts: 2 })
    })

    it("keeps everything waiting while the run is PENDING or PAUSED", () => {
        for (const status of ["PENDING", "PAUSED"] as const) {
            const states = nodeStates(ORDER, [], status)
            expect(ORDER.map((id) => states[id]?.state)).toEqual(["waiting", "waiting", "waiting"])
        }
    })

    it("marks an escalated node failed with its error and counts retries", () => {
        const logs = [
            log("A", "NODE_COMPLETED"),
            log("B", "NODE_RETRYING"),
            log("B", "NODE_RETRYING"),
            log("B", "ESCALATED", { message: "Discord returned 500" }),
        ]
        const states = nodeStates(ORDER, logs, "FAILED")
        expect(states.B).toEqual({ state: "failed", attempts: 3, error: "Discord returned 500" })
        expect(states.C).toEqual({ state: "skipped", attempts: 0 })
    })

    it("marks a NODE_FAILED node failed", () => {
        const states = nodeStates(ORDER, [log("A", "NODE_FAILED", { message: "boom" })], "FAILED")
        expect(states.A).toEqual({ state: "failed", attempts: 1, error: "boom" })
    })

    it("skips the unfinished nodes once a run is CANCELLED or COMPLETED", () => {
        for (const status of ["CANCELLED", "COMPLETED"] as const) {
            const states = nodeStates(ORDER, [log("A", "NODE_COMPLETED")], status)
            expect(states.B).toEqual({ state: "skipped", attempts: 0 })
            expect(states.C).toEqual({ state: "skipped", attempts: 0 })
        }
    })

    it("counts every NODE_RETRYING log toward attempts", () => {
        const logs = [log("A", "NODE_RETRYING"), log("A", "NODE_RETRYING"), log("A", "NODE_COMPLETED")]
        expect(nodeStates(ORDER, logs, "RUNNING").A).toEqual({ state: "done", attempts: 3, output: null })
    })

    it("ignores logs without a node id", () => {
        const states = nodeStates(ORDER, [log(null, "RUN_STOPPED")], "RUNNING" satisfies ExecutionStatus)
        expect(states.A).toEqual({ state: "running", attempts: 1 })
    })
})

describe("planOrder", () => {
    it("uses the order from PLAN_CREATED metadata", () => {
        const logs = [log("A", "NODE_COMPLETED"), log(null, "PLAN_CREATED", { metadata: { order: ["C", "A"] } })]
        expect(planOrder(logs, ["A", "C"])).toEqual(["C", "A"])
    })

    it("falls back to the snapshot order when no plan was logged", () => {
        expect(planOrder([], ORDER)).toEqual(ORDER)
    })

    it("falls back to the snapshot order when the plan metadata is malformed", () => {
        const logs = [log(null, "PLAN_CREATED", { metadata: { order: "A" } })]
        expect(planOrder(logs, ORDER)).toEqual(ORDER)
    })
})
