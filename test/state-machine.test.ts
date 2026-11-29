import { describe, expect, it } from "vitest";
import { assertTransition, canTransition } from "../src/orchestration/state-machine.js";

describe("job state transitions", () => {
  it("allows the successful workflow", () => {
    const path = [
      "received", "validating", "reproducing", "planning", "fixing",
      "verifying", "awaiting_approval", "publishing", "completed",
    ] as const;
    for (let index = 0; index < path.length - 1; index += 1) {
      expect(canTransition(path[index]!, path[index + 1]!)).toBe(true);
    }
  });

  it("allows active states to fail", () => {
    expect(canTransition("fixing", "failed")).toBe(true);
    expect(canTransition("awaiting_approval", "failed")).toBe(true);
  });

  it("rejects skipped and terminal transitions", () => {
    expect(() => assertTransition("received", "fixing"))
      .toThrow("Invalid job state transition");
    expect(canTransition("completed", "failed")).toBe(false);
    expect(canTransition("failed", "validating")).toBe(false);
  });
});
