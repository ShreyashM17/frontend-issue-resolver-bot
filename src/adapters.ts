import type { Approval, IssueRequest, JobRecord, ProjectConfig } from "./types.js";

export interface SlackAdapter {
  acknowledge(request: IssueRequest): Promise<void>;
  postStatus(request: IssueRequest, message: string): Promise<void>;
}

export interface AgentAdapter {
  start(project: ProjectConfig, request: IssueRequest): Promise<string>;
  send(sessionId: string, input: string): Promise<void>;
  stream(sessionId: string): AsyncIterable<unknown>;
  cancel(sessionId: string): Promise<void>;
  collect(sessionId: string): Promise<unknown>;
}

export interface BrowserAdapter {
  reproduce(request: IssueRequest, project: ProjectConfig): Promise<unknown>;
  capture(job: JobRecord): Promise<string>;
  repeat(job: JobRecord): Promise<unknown>;
  collect(job: JobRecord): Promise<unknown>;
}

export interface Reporter {
  build(job: JobRecord): Promise<string>;
}

export interface Publisher {
  summarizeDiff(job: JobRecord): Promise<string>;
  commit(job: JobRecord, approval: Approval): Promise<string>;
  push(job: JobRecord, approval: Approval): Promise<void>;
  createPullRequest(job: JobRecord, approval: Approval): Promise<string>;
}

export function assertJobApproval(job: JobRecord, approval: Approval): void {
  if (job.state !== "awaiting_approval" || approval.jobId !== job.id) {
    throw new Error("Publishing requires approval bound to the awaiting job");
  }
}
