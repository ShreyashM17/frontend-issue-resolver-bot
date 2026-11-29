# Slack-to-UI-Fix Tool — Implementation Plan

## Product Goal

Build a Windows-hosted Slack integration that receives a UI issue, reproduces
it in an allowlisted local application, delegates a tightly scoped fix to
Codex, verifies the result visually and through minimal tests, produces a
before/after report, and requires human approval before pushing a branch and
opening a pull request.

The MVP runs on one Windows machine. It uses Slack Socket Mode, TypeScript and
Node.js, Codex as the first agent backend, Playwright with a dedicated saved
browser profile, a checked-in project registry, and GitHub for pull requests.
Claude Code may be added later through the same agent interface.

## Feasibility and Constraints

The workflow is feasible with the available Codex Desktop/CLI, Slack Socket
Mode, Playwright, Git, and GitHub CLI/API.

- Desktop UI automation is acceptable only for the Phase 2 proof-of-concept.
  Production orchestration must use the Codex CLI or app-server.
- Slack text and attachments are untrusted data, never operational policy.
- Repositories, routes, users, channels, commands, and application origins are
  allowlisted.
- Jobs are isolated and serialized per repository.
- Reproduction or verification uncertainty fails closed.
- No remote Git mutation occurs before an authorized Slack user approves it.
- The system never merges a pull request automatically.

Primary risks are nondeterministic reproduction steps, stale authentication,
prompt injection, desktop automation fragility, secrets in screenshots/logs,
and applications without stable selectors.

## Phase 1 — Code Setup

Create a TypeScript/Node.js project with modules for Slack, configuration, job
orchestration, Codex, browser automation, reporting, GitHub, and persistence.

The checked-in project registry must define, per repository:

- Alias, absolute local path, and default branch.
- Install, start, health-check, and minimal test commands.
- Base URL, allowed routes, and browser profile path.
- Names of optional environment variables, never their secret values.

Add structured logging with secret redaction and these job states:
`received`, `validating`, `reproducing`, `planning`, `fixing`, `verifying`,
`awaiting_approval`, `publishing`, `completed`, and `failed`.

Add `.env.example`, ignore credentials/browser profiles/job artifacts, and
create `docs/progress.md` with a section per phase covering changes, decisions,
tests, limitations, and deferred work.

Minimal tests cover configuration validation, secret redaction, valid state
transitions, and rejection of unregistered repositories.

Acceptance: installation, type-checking, and tests succeed; a sample project
configuration loads; no credentials are committed.

## Phase 2 — Slack Mention to Codex Desktop Proof-of-Concept

Create a Slack app manifest using Socket Mode with `app_mention`,
`app_mentions:read`, and `chat:write`.

On a valid mention, acknowledge immediately, deduplicate using Slack event ID
plus channel/thread timestamp, enqueue one local job, focus Codex Desktop, type
exactly `Hey codex`, submit it, and reply in the originating Slack thread with
success or a concise failure reason.

Keep desktop control behind a feature flag. Record explicitly that this phase
does not support issue context, repository work, screenshots, or fixes.

Minimal tests cover mention parsing, deduplication, one controller invocation,
and Codex Desktop missing/input-not-found failures. Perform one manual Windows
smoke test.

Acceptance: one bot mention produces exactly one submitted `Hey codex` message
and one Slack thread status response.

## Phase 3 — Slack Issue to a Running Codex Session

Replace desktop typing with programmatic Codex execution. A mention responds
with an **Open issue form** button. The Slack modal requires:

- Project/repository alias.
- Application route or URL.
- Issue description and expected behavior.
- Reproduction steps.
- Optional screenshot or thread context.

Define an `AgentAdapter` supporting start, input, event streaming, cancellation,
and result collection. Implement Codex first using structured CLI execution;
move to app-server only when persistent sessions or streamed approvals require
it.

The generated prompt includes the selected project/route, delimited untrusted
user context, the exact issue, a strict scope rule, planning and verification
requirements, and a prohibition on unrelated cleanup.

Use a clean Git worktree or reject the job. Start the configured app server,
poll its health check, publish coarse sanitized statuses to Slack, and persist
sanitized job metadata plus the Codex session ID.

Minimal tests cover modal validation, project/URL allowlists, prompt isolation,
mock agent lifecycle, server timeout/cancellation/cleanup, and one sample
frontend integration.

Acceptance: a valid Slack form starts the selected app, launches a scoped Codex
run in the correct project, and reports completion or failure in the thread.

## Phase 4 — Reproduction, Screenshots, and Visual Verification

Use Playwright with a dedicated persistent browser profile. Restrict navigation
to the configured origin.

Before edits:

1. Execute the submitted route and reproduction steps.
2. Record route, viewport, actions, and console errors.
3. Capture a before screenshot.
4. Create a job Markdown note containing the observed issue, scope, proposed
   approach, assumptions, and verification plan.

Pass the screenshot and note to Codex. After the fix, restart or reload the
application, repeat the identical viewport and actions, capture the after
screenshot and console output, and calculate a targeted visual comparison as
supporting—not sole—evidence.

If reproduction fails, stop before code changes. Keep job notes and screenshots
in ignored artifact storage unless a project explicitly opts in.

Minimal tests cover allowed origins, profile validation, artifact isolation,
the no-edit-on-reproduction-failure rule, identical before/after scenarios, and
a fixture page with a known UI defect. Manually inspect evidence for leaked
tokens or unrelated tabs.

Acceptance: each successful job has trustworthy before/after screenshots, a
scoped work note, repeated reproduction, console evidence, and a verification
outcome.

## Phase 5 — Complete Architecture and Pull Request Workflow

### Runtime Flow

1. A Slack mention opens the issue modal.
2. The orchestrator validates requester, repository, route, and queue capacity.
3. It creates a job worktree and artifact directory.
4. It starts the app and waits for a successful health check.
5. Playwright reproduces the issue and captures before evidence.
6. Codex prepares the work note and implements only the requested fix.
7. The orchestrator runs targeted tests, type-checking, and repeated browser
   verification.
8. It posts the report and enters `awaiting_approval`.
9. An authorized user chooses **Approve and create PR** or **Reject**.
10. Only after approval, the publisher commits, pushes a bot-owned branch, and
    opens the pull request.
11. Slack receives the PR link and final status; processes and temporary
    worktrees are cleaned up.

### Report

Include the request and repository, reproduction status, before/after images,
files and line counts, what changed and why, tests and browser checks, explicit
assumptions, straightforward versus uncertain conclusions, scope confirmation,
deferred issues, and branch/PR information after approval.

### Safety and Reliability

- Allowlist Slack workspaces/channels/users, repositories, routes, origins, and
  executable commands.
- Delimit all external content as untrusted data and prevent it from changing
  approval, command, repository, or secret policy.
- Serialize jobs per repository and enforce global concurrency/runtime limits.
- Reject dirty repositories unless safe worktree isolation is possible.
- Offer approval only after configured checks succeed.
- Support Cancel, Retry Reproduction, and Reject actions.
- Redact logs and minimize retention of source code and Slack content.
- Persist state so a crash cannot repeat a push or create duplicate PRs.
- Report GitHub failures as safely retryable and never merge automatically.

Minimal end-to-end tests cover the happy path with mocked publishing,
reproduction failure, verification failure, rejection, unauthorized approval,
duplicate Slack delivery, crash recovery, prompt injection containment, and
retryable GitHub failures. Validate one real test repository with a temporary
draft PR and close it after manual review.

Acceptance: an authorized Slack user receives an evidence-backed scoped report;
approval creates exactly one reviewable PR; no remote mutation occurs earlier.

## Public Interfaces

- `ProjectConfig`: repository identity/path, Git defaults, command allowlist,
  server health check, allowed origins/routes, tests, and browser profile.
- `IssueRequest`: Slack identifiers, requester, project, route, issue, expected
  behavior, reproduction steps, and attachment references.
- `JobRecord`: immutable request, state/timestamps, artifacts, agent session,
  verification outcome, approval, and PR metadata.
- `AgentAdapter`: start, send, stream, cancel, and collect operations.
- `BrowserAdapter`: reproduce, capture, repeat, and collect browser evidence.
- `Publisher`: summarize the diff, commit, push, and create a PR. Remote methods
  require a job-bound approval from an authorized Slack user.
- Slack actions: open form, cancel, retry reproduction, approve/create PR, and
  reject.

## Defaults and Non-Goals

- One Windows worker; Node.js and TypeScript.
- Slack Socket Mode initially; hosted Events API may replace its transport.
- Codex first; Claude Code is deferred behind `AgentAdapter`.
- Checked-in project registry; dedicated Playwright test profile.
- The Slack modal is authoritative; free-form inference is not.
- Human approval is mandatory before push/PR.
- Tests stay minimal and focus on state, security boundaries, orchestration
  failures, one browser fixture, and one end-to-end happy path.
- Every phase updates `docs/progress.md`.

## Model Selection and Token Efficiency

Use the least expensive model that is reliable for the current task. Do not
load the whole repository or repeat the entire plan in every prompt. Future
chats should read this file, inspect only the relevant code paths, and use
`docs/progress.md` to recover completed work and open decisions.

Model names and availability can change. Treat the recommendations below as
roles: use the current fast coding model where `GPT-6.2 Sol` is named, and the
current high-capability reasoning model where `GPT-6.2 Astra` is named.

| Phase | Recommended model | Use the stronger model when | Token-saving guidance |
| --- | --- | --- | --- |
| Phase 1 — Setup | GPT-6.2 Sol, low or medium reasoning | Designing a nonstandard persistence or security boundary | Work from schemas and interfaces; avoid generating unused abstractions. |
| Phase 2 — Desktop proof-of-concept | GPT-6.2 Sol, medium reasoning | Windows UI automation is unreliable or accessibility discovery requires deeper diagnosis | Keep the proof-of-concept isolated; do not discuss later architecture in the implementation prompt. |
| Phase 3 — Slack and Codex session | GPT-6.2 Sol, medium or high reasoning | Approval handling, process lifecycle, prompt-injection boundaries, or app-server protocol design is unclear | Implement one vertical path at a time and provide only the relevant Slack, agent, or process files. |
| Phase 4 — Browser verification | GPT-6.2 Sol, high reasoning | Reproduction is nondeterministic, authentication is complex, or screenshot evidence is ambiguous | Reuse a fixed Playwright scenario and viewport; send screenshots only when visual inspection is required. |
| Phase 5 — End-to-end and publishing | GPT-6.2 Astra, high reasoning for architecture/review; GPT-6.2 Sol for routine implementation | Reviewing authorization, crash recovery, idempotency, Git safety, or the final end-to-end design | Ask Astra for bounded design or review decisions, then hand the decision-complete task to Sol for implementation. |

Do not default every phase to the strongest model. Escalate only for a concrete
reason, such as unresolved architecture, security-critical behavior, repeated
test failures, nondeterministic reproduction, or a cross-system race condition.
Return to the faster coding model after the difficult decision is documented.

### Sub-Phase Rule

Any phase may be divided into sub-phases when completing it in one chat would
require broad context, mix unrelated risks, or make testing difficult. Prefer a
split when a phase contains more than one independently verifiable integration
boundary.

Each sub-phase must:

1. Have one concrete outcome and acceptance check.
2. Leave the repository in a working, testable state.
3. Update `docs/progress.md` with completed work and the exact next step.
4. Preserve the parent phase's safety and acceptance requirements.
5. Avoid implementing later sub-phases speculatively.
6. End with a user handoff that states what the user should test, the expected
   result, and any information, access, credentials, configuration, or decision
   needed before the next sub-phase. State explicitly when nothing is needed.

Recommended default decomposition:

- **Phase 1:** 1A project/tooling setup; 1B types, configuration, and state;
  1C persistence, logging, and baseline tests.
- **Phase 2:** 2A Slack mention/deduplication; 2B Windows Codex Desktop control;
  2C Slack response and manual smoke test.
- **Phase 3:** 3A issue modal and validation; 3B Codex adapter and scoped prompt;
  3C worktree/server lifecycle; 3D integrated Slack-to-Codex run.
- **Phase 4:** 4A Playwright profile/origin controls; 4B before reproduction and
  work note; 4C after reproduction and comparison; 4D artifact/report tests.
- **Phase 5:** 5A orchestrator and recovery; 5B report and approval actions;
  5C Git/GitHub publisher; 5D security/idempotency tests; 5E real test-repository
  validation.

The decomposition is a default, not mandatory ceremony. Combine adjacent
sub-phases when the change remains small and independently testable; split them
further when a new integration or safety boundary appears.

## Phase Completion Diagrams

At the end of every phase, generate or update a Markdown architecture document
under `docs/architecture/phase-N.md`. A phase is not complete until this
document exists, accurately reflects the implemented code, and is linked from
that phase's entry in `docs/progress.md`.

Use Mermaid diagrams so they remain version-controlled, searchable, and easy
to update. Each phase document must include:

- **Code structure:** implemented modules and their dependency direction.
- **Runtime flow:** how an event or job moves through the phase, including
  success, failure, and human-approval boundaries where applicable.
- **APIs and interfaces:** public interfaces, important methods, event shapes,
  configuration boundaries, and external APIs actually used by the code.
- **Responsibilities:** one concise description of what each component owns and
  what it deliberately does not own.
- **State and artifacts:** persisted job state, screenshots, reports, worktrees,
  or other outputs introduced by the phase.
- **Known gaps:** behavior intentionally deferred to later phases.

The diagram must describe the implementation as it exists, not the future plan.
When a later phase changes an earlier boundary, update the latest phase diagram
and any earlier diagram whose statements would otherwise become misleading.
Keep diagrams compact enough to understand without reading source code first.

Recommended diagrams per document:

1. A Mermaid `flowchart` for modules, ownership, and dependency direction.
2. A Mermaid `sequenceDiagram` for the primary runtime/API interaction.
3. A small Markdown table mapping components and APIs to responsibilities.

## 512-Line Bug-Check Rule

During implementation, perform a focused bug check after every 512 cumulative
lines of implementation code added or materially changed since the previous
checkpoint. The counter spans files and chats within the active phase and
resets to zero after a completed checkpoint. Documentation, generated files,
lockfiles, vendored code, snapshots, and unchanged moved lines do not count.
Tests count only when their logic is added or materially changed.

Do not delay a checkpoint merely because a sub-phase is unfinished. If a change
crosses more than one 512-line boundary, perform a checkpoint for each crossed
boundary or split the change before continuing. Also run a final bug check at
the end of every phase even when fewer than 512 lines have accumulated.

Each checkpoint must:

1. Review the current diff for correctness, unintended scope, unsafe command
   execution, secret exposure, missing validation, and broken error handling.
2. Run the smallest relevant automated tests plus type-checking or static
   analysis available at that point.
3. Inspect state transitions, cleanup paths, retries/idempotency, and external
   side effects affected by the new code.
4. Add or adjust a targeted regression test for each confirmed bug.
5. Record the checkpoint in `docs/progress.md` with approximate cumulative
   lines reviewed, commands run, findings, fixes, remaining risks, and the new
   counter value.

## User Handoff After Changes

Every phase and independently testable sub-phase that changes code must add a
`User validation and inputs needed` section to its `docs/progress.md` entry.
Keep it practical and scoped to the work just completed. Include:

1. Automated checks already run by the agent, so the user does not need to
   repeat them unless desired.
2. Manual checks the user should perform, with exact commands or UI steps and
   the expected result.
3. Inputs required from the user before continuing, such as allowlisted paths,
   Slack app configuration, credentials, access, or a product decision. Never
   ask the user to commit secret values; direct them to ignored environment or
   credential storage.
4. Optional checks clearly labeled as optional.
5. `None` when there is no manual validation or input required.

Do not shift automatable verification to the user. The agent remains responsible
for type-checking, targeted automated tests, builds, and other checks available
in the workspace. User testing is reserved for environment-specific behavior,
visual judgment, real-account integrations, and decisions only the user can make.

Use a progress entry with this shape:

```md
### Bug Check — Phase 3, Checkpoint 2

- Trigger: 1,024 cumulative implementation lines reviewed.
- Checks run: `npm test`, `npm run typecheck`.
- Findings: One confirmed cancellation cleanup bug; one accepted limitation.
- Fixes/tests: Describe the fix and regression test.
- Remaining risks: Concise list or `None known`.
- Counter after checkpoint: 0/512.
```

The checkpoint is a review and verification gate, not permission to inflate the
test suite. Keep fixes and tests targeted to confirmed risks. A failed bug check
blocks further feature implementation until confirmed issues are fixed or
explicitly documented as a safe, bounded limitation.

