import type { ExecutionStatus, Role, WorkflowStatus } from "@agentflow/shared"
import type { ExecutionStatus as DbExecutionStatus, Role as DbRole, WorkflowStatus as DbWorkflowStatus } from "../generated/prisma/enums.js"

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never

// fails to compile if the shared lists drift from the database enums
export const SHARED_ENUMS_MATCH: [Same<Role, DbRole>, Same<WorkflowStatus, DbWorkflowStatus>, Same<ExecutionStatus, DbExecutionStatus>] = [
    true,
    true,
    true,
]
