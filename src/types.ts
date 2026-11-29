export const JOB_STATES = [
  "received",
  "validating",
  "reproducing",
  "planning",
  "fixing",
  "verifying",
  "awaiting_approval",
  "publishing",
  "completed",
  "failed",
] as const;

export type JobState = (typeof JOB_STATES)[number];

export interface CommandConfig {
  readonly install: readonly string[];
  readonly start: readonly string[];
  readonly healthCheck: readonly string[];
  readonly test: readonly string[];
}

export interface ProjectConfig {
  readonly alias: string;
  readonly localPath: string;
  readonly defaultBranch: string;
  readonly commands: CommandConfig;
  readonly baseUrl: string;
  readonly allowedRoutes: readonly string[];
  readonly browserProfilePath: string;
  readonly optionalEnvironmentVariables: readonly string[];
}

export interface IssueRequest {
  readonly workspaceId: string;
  readonly channelId: string;
  readonly threadTimestamp: string;
  readonly requesterId: string;
  readonly projectAlias: string;
  readonly route: string;
  readonly issue: string;
  readonly expectedBehavior: string;
  readonly reproductionSteps: readonly string[];
  readonly attachmentReferences: readonly string[];
}

export interface Approval {
  readonly approvedBy: string;
  readonly approvedAt: string;
  readonly jobId: string;
}

export interface JobRecord {
  readonly id: string;
  readonly request: IssueRequest;
  readonly state: JobState;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly artifacts: readonly string[];
  readonly agentSessionId?: string;
  readonly verificationOutcome?: "passed" | "failed";
  readonly approval?: Approval;
  readonly pullRequestUrl?: string;
  readonly failureReason?: string;
}
