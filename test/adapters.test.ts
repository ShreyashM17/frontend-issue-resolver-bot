import { describe, expect, it } from "vitest";
import { assertJobApproval } from "../src/adapters.js";
import type { Approval, JobRecord } from "../src/types.js";

const approval: Approval = {
  approvedBy: "U1",
  approvedAt: "2026-11-29T00:00:00.000Z",
  jobId: "job-1",
};

const job = {
  id: "job-1",
  state: "awaiting_approval",
} as JobRecord;

describe("publisher approval guard", () => {
  it("accepts approval bound to the awaiting job", () => {
    expect(() => assertJobApproval(job, approval)).not.toThrow();
  });

  it("rejects mismatched approval or job state", () => {
    expect(() => assertJobApproval(job, { ...approval, jobId: "job-2" })).toThrow();
    expect(() => assertJobApproval({ ...job, state: "verifying" }, approval)).toThrow();
  });
});
