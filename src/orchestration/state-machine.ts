import type { JobState } from "../types.js";

const transitions: Readonly<Record<JobState, ReadonlySet<JobState>>> = {
  received: new Set(["validating", "failed"]),
  validating: new Set(["reproducing", "failed"]),
  reproducing: new Set(["planning", "failed"]),
  planning: new Set(["fixing", "failed"]),
  fixing: new Set(["verifying", "failed"]),
  verifying: new Set(["awaiting_approval", "failed"]),
  awaiting_approval: new Set(["publishing", "failed"]),
  publishing: new Set(["completed", "failed"]),
  completed: new Set(),
  failed: new Set(),
};

export function canTransition(from: JobState, to: JobState): boolean {
  return transitions[from].has(to);
}

export function assertTransition(from: JobState, to: JobState): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid job state transition: ${from} -> ${to}`);
  }
}
