<!-- markdownlint-disable MD013 -->

# Supervised Session Workloads Specification Delta

## ADDED Requirements

### Requirement: AC-001 pi-sessions uses only configured Router Service V2 for Pi-model work

Every executable Pi Agent or auxiliary completion workload owned by `pi-sessions` SHALL be submitted through exactly one compatible configured `pi-agent-router` Service V2 instance. The package SHALL NOT construct an Agent session, call a direct completion API, construct its own Router runtime/Supervisor/Worker, use Service V1 execution, or expose an executable direct-dispatch fallback.

#### Scenario: Router Service V2 is unavailable

- **WHEN** ask, handoff, or auto-title cannot discover one configured compliant Service V2 instance
- **THEN** the workload fails closed through its existing feature error channel with Router remediation and no foreground/direct execution occurs

### Requirement: AC-002 session_ask preserves its contract through a private V2 full-Agent job

`session_ask` SHALL preserve target resolution, evidence-first navigation, `session_search`, `session_read`, read-only workspace tools, `provide_results`, answer/relevant-file output, optional debug/audit fields, cancellation, progress, and collapsed/expanded rendering. Raw session entries, navigation maps, index handles, project instructions, prompts, and captured result arguments SHALL remain in `pi-sessions` private capability closures and SHALL NOT appear in the public task/descriptor/audit surface.

#### Scenario: A supervised ask reads private evidence

- **WHEN** a V2 Worker searches and reads a target session and calls `provide_results`
- **THEN** the parent capabilities return the same structured answer semantics after terminal cleanup, while public Router metadata contains only minimized aggregates and redacted route/lifecycle fields

#### Scenario: The Worker omits structured results

- **WHEN** a full-Agent job terminates without valid `provide_results` arguments
- **THEN** `session_ask` fails instead of accepting assistant prose or invoking a legacy/direct fallback

### Requirement: AC-003 handoff preserves structured extraction through a private V2 full-Agent job

Handoff generation SHALL keep conversation serialization, read-only workspace tools, `create_handoff_context`, context normalization, draft assembly, source session identifiers, command/tool behavior, and cancellation semantics in `pi-sessions`. The selected Worker SHALL be chosen only by Router V2 and structured context SHALL be accepted only from the private parent capability after successful cleanup.

#### Scenario: A handoff is generated

- **WHEN** the user requests a handoff from a non-empty session
- **THEN** one bounded owner-associated V2 full-Agent job may inspect the private conversation/workspace capabilities, returns structured context, and produces the existing draft/result shape without foreground model/thinking inheritance

#### Scenario: Handoff extraction is cancelled or malformed

- **WHEN** the caller aborts or the Worker does not call `create_handoff_context` with valid arguments
- **THEN** no draft is applied and no direct Agent fallback executes

### Requirement: AC-004 auto-title preserves behavior through a V2 completion job

Manual, periodic, and bulk auto-title generation SHALL preserve context selection, system/user prompt semantics, max-token bound, title normalization, empty/error/timeout reporting, session-epoch protection, state persistence, and UI behavior while executing as Router Service V2 `completion` jobs. Router configuration SHALL be the sole Worker target authority; foreground and feature-local model/thinking settings SHALL NOT select the completion target.

#### Scenario: A title is generated

- **WHEN** an eligible title request has conversation context
- **THEN** a bounded owner-associated completion job returns text that is normalized and applied exactly once only while the originating session epoch remains current

#### Scenario: A title job fails

- **WHEN** discovery, admission, execution, cleanup, timeout, or empty output fails
- **THEN** the existing failure/UI/state path records a sanitized Router/model label and no direct provider completion fallback runs

### Requirement: AC-005 all migrated jobs are bounded, owner-associated, cleanup-gated, and private

Each migrated job SHALL have an opaque unique job ID, explicit session owner with bound policy, exact capability-name manifest, process isolation, ephemeral retention, no undeclared dependencies, caller/session cancellation signal, and finite route/attempt/overall/deadline budgets. Consumers SHALL accept output only after terminal success and confirmed cleanup. Job/task/progress/audit data SHALL exclude raw prompts, questions, titles, conversation bodies, tool arguments/results, filesystem paths, secrets, and hidden reasoning.

#### Scenario: A session ends during work

- **WHEN** the owning caller/session signal aborts while a job is queued or running
- **THEN** Service V2 owns cancellation through process exit and cleanup, the consumer does not apply late output, and the feature exposes only its compatible cancelled/failure behavior

#### Scenario: Cleanup is incomplete

- **WHEN** the service reports success-like output without `cleanupComplete`
- **THEN** the consumer rejects the result and does not render/apply it

### Requirement: AC-006 migration is regression-tested, compliant, documented, and locally reviewable

The maintained fork SHALL include deterministic tests for V2 discovery, descriptors, capabilities, structured capture, completion output, privacy, cancellation, failure, cleanup, rendering, and extension orchestration. Source verification SHALL find no direct Agent/completion or Service V1 execution path. Package/docs and the global Supervisor ledger SHALL record exact automated evidence, local commits, rollback boundary, and pending human acceptance without changing active configuration or remotes.

#### Scenario: The T109 review packet is prepared

- **WHEN** implementation verification completes
- **THEN** focused and full checks, LSP/lint/audit/OpenSpec/diff/UTF-8/residue evidence are recorded, local history is reviewable, T109 alone is marked complete, and T110 remains pending
