import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { JobRecord, JobState } from "../types.js";
import { assertTransition } from "../orchestration/state-machine.js";

export interface JobStore {
  create(job: JobRecord): Promise<void>;
  get(id: string): Promise<JobRecord | undefined>;
  transition(id: string, state: JobState, now?: Date): Promise<JobRecord>;
}

export class JsonJobStore implements JobStore {
  constructor(private readonly directory: string) {}

  async create(job: JobRecord): Promise<void> {
    if (!/^[A-Za-z0-9_-]+$/.test(job.id)) throw new Error("Invalid job ID");
    await mkdir(this.directory, { recursive: true });
    if (await this.get(job.id)) throw new Error(`Job already exists: ${job.id}`);
    await this.#write(job);
  }

  async get(id: string): Promise<JobRecord | undefined> {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("Invalid job ID");
    try {
      return JSON.parse(await readFile(this.#path(id), "utf8")) as JobRecord;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }

  async transition(id: string, state: JobState, now = new Date()): Promise<JobRecord> {
    const job = await this.get(id);
    if (!job) throw new Error(`Unknown job: ${id}`);
    assertTransition(job.state, state);
    const updated = { ...job, state, updatedAt: now.toISOString() };
    await this.#write(updated);
    return updated;
  }

  #path(id: string): string {
    return path.join(this.directory, `${id}.json`);
  }

  async #write(job: JobRecord): Promise<void> {
    const target = this.#path(job.id);
    const temporary = `${target}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(job, null, 2)}\n`, {
      encoding: "utf8",
      flag: "wx",
    });
    await rename(temporary, target);
  }
}
