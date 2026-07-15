<!-- markdownlint-disable MD013 -->

# Technical Design: Supervisor Service V2 Consumer Migration

## Context

The maintained fork currently has three Pi-model dispatch paths:

1. `extensions/session-ask/routed-agent.ts` discovers Service V1 and passes private `PiSdkExecutionPayload` closures to `execute()`; `extensions/session-ask/agent.ts` still exports an executable direct `createAgentSession()` fallback.
2. `extensions/session-handoff/extract.ts` serializes the current conversation, constructs read-only tools plus `create_handoff_context`, and directly creates an in-memory Agent session using the foreground model/thinking level.
3. `extensions/session-auto-title/generate.ts` authenticates a feature-selected/foreground fallback model and directly calls `completeSimple()`.

Router Service V2 accepts immutable `AgentJobDescriptorV2` metadata plus a private Worker execution payload and optional parent-side `AgentJobCapability` closures. Full-Agent and completion execution occurs in a fresh child process. The service owns admission, target selection, ownership, cancellation, process exit, cleanup, result publication, and redacted audit.

## Goals / Non-Goals

**Goals:**

- Make Service V2 the only executable Pi Agent/completion path in `pi-sessions`.
- Keep all session-domain data and capabilities private to this package.
- Preserve user-facing ask, handoff, and auto-title behavior, including cancellation and failure rendering.
- Submit bounded, owner-associated, process-isolated jobs whose public metadata contains no raw prompt/session content.
- Keep the implementation injectable and deterministically testable without paid inference.

**Non-Goals:**

- Reimplementing Router policy, Worker execution, or cleanup in this package.
- Changing active settings or attestation state.
- Preserving the old direct runner as an emergency executable fallback; rollback remains Git/package/configuration rollback.

## Decisions

### D-001: Use one narrow shared V2 consumer seam

Create `extensions/shared/agent-router-v2.ts` with:

- a cached, injectable configured Service V2 resolver built from `pi.events`;
- descriptor/task helpers that generate opaque UUID job IDs, explicit session owners, bounded deadlines, process isolation, and ephemeral retention;
- a stream consumer that translates redacted lifecycle states to optional progress and returns only after the terminal cleanup barrier;
- a read-only Pi-tool-to-`AgentJobCapability` adapter; and
- a V2-to-compatible `RouteAuditRecord` adapter for existing ask rendering.

The helper SHALL not own configuration, routing, Worker state, retries, or raw session data.

### D-002: Bind every workload to an explicit session owner and signal

Ask and interactive handoff use the caller-provided `AbortSignal`. Auto-title creates a deadline controller and combines it with session lifecycle cancellation. Owner IDs use the feature plus opaque Pi session ID; job IDs use feature plus random UUID and contain no title, question, path, or prompt text. Each descriptor uses `{ mode: "bound" }`, process isolation, ephemeral retention, no dependencies, and a deadline equal to the workload's overall budget.

A missing caller signal is replaced only by a local bounded controller for exported compatibility helpers; production extension paths always supply lifecycle/caller cancellation.

### D-003: Model each workload with the correct V2 job class

- Ask: `jobClass: "full-agent"`, interactive priority, sensitive/read side effect, structured tool output, up to the existing overall budget.
- Handoff: `jobClass: "full-agent"`, interactive priority, sensitive/read side effect, structured tool output, bounded extraction deadline.
- Auto-title: `jobClass: "completion"`, interactive priority for manual work and background priority for automatic/bulk work, sensitive/no-side-effect task, text output, caller-configured timeout.

Router configuration is the sole target/model/thinking authority. Existing feature settings remain parseable so configuration files and UI do not break, but they do not select a Worker target.

### D-004: Convert ask tools into private parent capabilities

Refactor `createSessionAskAttempt()` to return the same prompt/system prompt and a fresh capability set:

- Pi read-only workspace tools: `read`, `grep`, `find`, `ls`;
- domain tools: `session_search`, `session_read`, `provide_results`.

The adapter invokes each existing tool implementation in the parent process with the Worker call's signal. Only serializable tool result content/details cross IPC. Navigation data, index handles, entry bodies, project instructions, and captured `provide_results` arguments remain in parent closures. A successful Worker terminal result without valid captured `provide_results` arguments is rejected.

The V1 payload/output-contract registry and exported `runSessionAskAgent` / `createLegacySessionAskExtension` paths are removed. `SessionAskRunner` remains as the test/public orchestration seam.

### D-005: Preserve ask output and route rendering with a compatibility audit adapter

The runner consumes V2 job state events for existing partial progress. On terminal success plus valid captured output it returns the unchanged `answer`, `relevantFiles`, optional `debugSessionPath`, and optional `routeAudit` fields. Because V2 Workers use in-memory sessions, `debugSessionPath` is normally absent; the field remains optional.

The compatibility audit contains only V2 job/attempt/audit metadata: selected candidate/model/thinking, elapsed time, terminal/failure class, and zero consumer-managed fallback count. It never reconstructs prompts or tool payloads.

### D-006: Convert handoff extraction to a structured full-Agent job

Conversation serialization and final draft assembly remain unchanged. A fresh capability set contains the same read-only `read`, `grep`, `find`, and `ls` tools plus `create_handoff_context`. The structured capability captures arguments in the parent, returns `terminate: true`, and validates/normalizes with the existing extraction functions after the service reports terminal success and cleanup complete.

The old foreground-model check, foreground thinking inheritance, resource loader, session manager, and direct Agent lifecycle code are removed. Existing exported function signatures remain source-compatible; an optional injected resolver is added for tests and embedders.

### D-007: Convert title generation to an auxiliary completion job

Keep context building, prompt construction, debug logging, normalization, title application, persistence, epoch checks, manual/periodic/bulk flows, and `AutoTitleFailure` shape. Replace authentication plus `completeSimple()` with a Service V2 completion payload containing the existing system prompt, one user message, and max-token bound.

The completion result is a string from the Worker. Empty or failed/cancelled/timed-out results map to the existing failure structure. The failure model label is the selected V2 attempt model when available, otherwise `Agent Router V2`. Existing model settings and resolver utilities remain readable/tested for backward configuration compatibility but are not execution authority.

### D-008: Fail closed and never recover through direct dispatch

Discovery/configuration/compliance errors, job admission failures, non-success terminal status, incomplete cleanup, malformed capability output, and empty completion output are surfaced through existing feature-specific error channels. No path calls direct Agent/completion APIs, selects `ctx.model`, or silently falls back to Service V1.

Rollback is restoring the prior Git/package selection and compatible Router configuration—not retaining a live bypass in admitted source.

## Interfaces and File Map

- `extensions/shared/agent-router-v2.ts`: resolver, descriptor, stream, tool-capability, signal/deadline, and audit helpers.
- `extensions/session-ask/agent.ts`: ask-domain prompt/navigation/private capabilities only.
- `extensions/session-ask/routed-agent.ts`: V2 task/job submission and output adaptation.
- `extensions/session-ask.ts`: default V2 runner; direct legacy factory removed.
- `extensions/session-handoff/extract.ts`: private extraction capability and V2 full-Agent submission.
- `extensions/session-handoff.ts`: pass the extension's V2 resolver through command/child-generated flows.
- `extensions/session-auto-title/generate.ts`: completion task/job submission and result normalization.
- `extensions/session-auto-title.ts`, `retitle.ts`, `wizard.ts`: pass the resolver and lifecycle signals through manual/automatic/bulk orchestration.
- `test/helpers/agent-router-v2.ts`: deterministic fake service/stream fixtures.
- focused ask/handoff/auto-title tests: private payload, job class, owner/signal, output, failure, and rendering regressions.

## Data and Control Flow

### Ask

1. Resolve target and load navigation locally.
2. Build minimized TaskContract aggregates.
3. Create fresh private capabilities and Worker prompt.
4. Discover one configured V2 service and stream the owner-bound full-Agent job.
5. Worker proxy calls parent capabilities; `provide_results` captures final structured data.
6. Service confirms process exit and cleanup, then publishes terminal result.
7. Consumer validates capture, obtains redacted V2 audit, and renders the compatible answer.

### Handoff

1. Serialize the selected Pi conversation locally.
2. Build generic aggregate task metadata and fresh read-only/structured capabilities.
3. Run one bound V2 full-Agent job with private extraction prompt.
4. Validate captured context and assemble the existing handoff draft locally.

### Auto-title

1. Build local title context and existing prompts.
2. Run one bound V2 completion job under timeout/session cancellation.
3. Normalize returned text and apply/persist it only if the session epoch still matches.

## Failure and Cancellation

- Discovery errors retain Router setup/migration/compliance remediation.
- Caller/session abort cancels queued/running jobs through the submitted signal.
- Deadline abort maps to existing timeout/failure text.
- A V2 terminal result is accepted only when `status === "succeeded"` and `cleanupComplete === true`.
- Structured full-Agent jobs additionally require valid parent capture; assistant prose is never treated as structured output.
- Errors are feature-local and contain no prompt/session body.

## Verification Strategy

- Static source scan proves no `createAgentSession`, `AgentRouterRuntime`, Service V1 execute path, or direct completion invocation remains in executable/exported `pi-sessions` source.
- Shared-helper tests verify descriptor validation, owner/signal binding, exact capability manifests, progress, success/failure/cleanup gates, and redacted audit mapping.
- Ask tests invoke private capability closures against fixture session evidence and prove raw sentinels are absent from descriptor/task/audit.
- Handoff tests prove read-only capability preservation, structured capture, cancellation, and unchanged draft assembly.
- Auto-title tests prove completion payload/class, Router-only selection, timeout/empty/error behavior, manual/periodic/bulk compatibility, and no direct completion.
- Run changed-file LSP, focused Vitest, exact `npm run check`, protected-source Biome stdin verification if required, npm audit, strict OpenSpec validation, Git diff/UTF-8 checks, and Worker/temp residue checks.

## Migration and Rollback

This Change modifies source only. It does not touch active Pi settings, compliance attestations, or installed npm files. T113 will audit and activate the final package set with backups. Before T113, rollback is switching back to the prior local commit/branch. After activation, rollback uses the T113 settings backup; no session/index/title-state data migration is required.

## Open Questions

- None blocking. Router V2's current single-attempt job behavior is accepted for T109; consumer-side quality retries are explicitly out of scope.
