import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { JsonJobStore } from "../src/persistence/job-store.js";
import type { JobRecord } from "../src/types.js";

const directories: string[] = [];

function job(id = "job-1"): JobRecord {
  return {
    id,
    state: "received",
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt: "2026-11-29T00:00:00.000Z",
    artifacts: [],
    request: {
      workspaceId: "W1",
      channelId: "C1",
      threadTimestamp: "1.0",
      requesterId: "U1",
      projectAlias: "frontend",
      route: "/",
      issue: "Button overlaps text",
      expectedBehavior: "Button does not overlap text",
      reproductionSteps: ["Open the page"],
      attachmentReferences: [],
    },
  };
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true })));
});

describe("JsonJobStore", () => {
  it("persists and transitions a job", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "slack-ui-fix-"));
    directories.push(directory);
    const store = new JsonJobStore(directory);
    await store.create(job());
    const updated = await store.transition(
      "job-1", "validating", new Date("2026-11-29T01:00:00.000Z"),
    );
    expect(updated.state).toBe("validating");
    expect((await store.get("job-1"))?.updatedAt).toBe("2026-11-29T01:00:00.000Z");
  });

  it("rejects duplicate jobs, invalid IDs, and invalid transitions", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "slack-ui-fix-"));
    directories.push(directory);
    const store = new JsonJobStore(directory);
    await store.create(job());
    await expect(store.create(job())).rejects.toThrow("Job already exists");
    await expect(store.get("../escape")).rejects.toThrow("Invalid job ID");
    await expect(store.transition("job-1", "fixing"))
      .rejects.toThrow("Invalid job state transition");
  });
});
