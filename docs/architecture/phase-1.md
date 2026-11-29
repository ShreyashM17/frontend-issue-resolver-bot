# Phase 1 Architecture — Code Setup

Phase 1 establishes local contracts and safety boundaries. It performs no Slack,
browser, Codex, Git, or GitHub side effects.

## Code structure

```mermaid
flowchart LR
  Entry["src/index.ts\npublic exports"] --> Types["types.ts\npublic records"]
  Entry --> Config["config.ts\nregistry validation"]
  Entry --> State["state-machine.ts\ntransition policy"]
  Entry --> Logging["logger.ts + redaction.ts\nstructured safe logs"]
  Entry --> Store["job-store.ts\nJSON persistence"]
  Entry --> Adapters["adapters.ts\nintegration contracts"]
  Config --> Types
  State --> Types
  Store --> State
  Store --> Types
  Adapters --> Types
  Logging --> Pino["Pino"]
  Config --> Zod["Zod"]
```

## Runtime flow

```mermaid
sequenceDiagram
  participant Boot as Future orchestrator
  participant Registry as ProjectRegistry
  participant Store as JsonJobStore
  participant State as State machine
  participant Log as Redacting logger

  Boot->>Registry: load(config/projects.json)
  Registry-->>Boot: validated ProjectConfig
  Boot->>Store: create(received JobRecord)
  Store-->>Boot: persisted JSON
  Boot->>Store: transition(jobId, validating)
  Store->>State: assertTransition(received, validating)
  alt valid
    State-->>Store: allowed
    Store-->>Boot: atomically persisted update
  else invalid
    State-->>Store: throw
    Store-->>Boot: no state change
  end
  Boot->>Log: structured event
  Log-->>Boot: secret-redacted JSON log
  Note over Boot: Publishing remains unavailable until a job-bound human approval exists.
```

## APIs and responsibilities

| Component/API | Owns | Deliberately does not own |
| --- | --- | --- |
| `ProjectRegistry` | Schema validation, unique aliases, registered-project lookup | Command execution or environment values |
| `JobRecord`, `IssueRequest`, `ProjectConfig` | Stable data contracts | Runtime behavior |
| `assertTransition` | Allowed forward and failure state transitions | Retries or orchestration |
| `JsonJobStore` | One JSON file per job, ID validation, atomic replacement | Queuing, locking across processes, cleanup |
| `createLogger`, `redactSecrets` | Structured output and recursive secret/token redaction | External log shipping |
| Adapter interfaces | Contracts for Slack, Codex, browser, reports, and publishing | Implementations, introduced in later phases |
| `assertJobApproval` | Job-bound approval prerequisite for publishing | Slack authorization policy or remote mutation |

## State and artifacts

- States: `received`, `validating`, `reproducing`, `planning`, `fixing`,
  `verifying`, `awaiting_approval`, `publishing`, `completed`, and `failed`.
- Checked-in registry: `config/projects.json`; it contains only environment
  variable names, never their values.
- Runtime jobs: ignored `data/jobs/<job-id>.json` files.
- Credentials, browser profiles, artifacts, logs, and build output are ignored.

## Known gaps

- No adapter has a runtime implementation yet.
- Persistence is suitable for one worker but has no inter-process lock or crash
  recovery policy yet.
- Authorization, route-to-origin resolution, command execution, queues, retries,
  and cleanup are deferred to later phases.
- The sample registry paths are illustrative and need to be changed to a real
  allowlisted frontend before runtime integration.
