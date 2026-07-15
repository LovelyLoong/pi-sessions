<!-- markdownlint-disable MD013 -->

# Change Proposal: Migrate pi-sessions Workloads to Supervisor Service V2

## User Intent

Complete global Supervisor task T109 by moving every Pi-model workload owned by this maintained `pi-sessions` fork—`session_ask`, handoff extraction, and auto-title generation—onto the one configured `pi-agent-router` Service V2 lifecycle domain. Preserve each feature's public interaction and keep session content, prompts, navigation, filesystem tools, and structured-result capture private to `pi-sessions`.

## Why

`session_ask` currently uses Router Service V1, while handoff extraction still creates an `AgentSession` directly and auto-title still invokes `completeSimple` directly. Those paths bypass the global Supervisor's admission, ownership, process isolation, cancellation escalation, cleanup barrier, audit, and compliance gate. The new compliance policy correctly treats such direct dispatch as non-compliant, so all three paths must become Service V2 jobs before controlled activation can proceed.

## Scope

### In Scope

- Add a narrow shared Service V2 consumer layer for configured discovery, typed job construction, owner-bound signals, streamed lifecycle progress, result checks, and compatible route evidence.
- Migrate `session_ask` from Service V1 execution to a process-isolated `full-agent` V2 job.
- Preserve private `session_search`, `session_read`, `provide_results`, read-only workspace tools, evidence-first prompts, target resolution, output shape, cancellation, progress, and rendering.
- Delete the executable/exported direct-Agent legacy ask path; retain only reusable session-domain prompt/navigation/capability code.
- Migrate handoff extraction to a process-isolated `full-agent` V2 job with private read-only workspace capabilities and structured `create_handoff_context` capture.
- Migrate auto-title generation to a process-isolated `completion` V2 job while preserving title normalization, timeout/failure semantics, periodic/manual/bulk behavior, state persistence, and UI behavior.
- Keep current settings readable for compatibility, but make Router configuration—not foreground or feature-local model/thinking settings—the execution-target authority.
- Add focused and full regression tests, strict OpenSpec evidence, and a local T109 completion handoff.

### Non-Goals

- Modifying Router V2 contracts, scheduling, Worker internals, compliance policy, or active machine settings.
- Migrating compaction/tree work (T110), Hermes (T111), or web-access (T112).
- Moving session JSONL, indexes, navigation, handoff assembly, title state, or UI ownership into `pi-agent-router`.
- Real package attestation/cutover (T113), paid model probes, remote pushes, merges, publication, tags, or `main` mutation.
- Claiming automated verification as developer acceptance.

## Capabilities

### New Capability

- `supervised-session-workloads`: all `pi-sessions` Agent/completion work is submitted as owner-bound Service V2 jobs with private capabilities and bounded lifecycle semantics.

### Modified Capabilities

- `session-ask`: replace Service V1/private in-process execution with a V2 full-Agent job and remove the direct legacy runner.
- `session-handoff`: replace direct `AgentSession` construction with a V2 full-Agent job and structured capability capture.
- `session-auto-title`: replace direct provider completion with a V2 completion job.

## Constraints and Assumptions

- Node.js `v24.14.1`, Pi `0.80.6`, `pi-sessions@0.8.0`, and the sibling Router continuation at `0cf50a4e2e2077b4abedc76966b3f0b72019e359` are the implementation baseline.
- Service V2 is discovered through `pi.events`; no consumer may construct Router/Supervisor/Worker instances.
- Every non-service V2 job carries a caller/session signal, a bounded deadline, process isolation, ephemeral retention, an explicit owner, and an exact capability-name manifest.
- Raw session/conversation content and tool arguments are private execution data and must not appear in task contracts, job identifiers, progress, status, or audit rendering.
- Missing, ambiguous, unconfigured, migration-required, or compliance-degraded Router service state fails closed with existing Router remediation.
- The historical completed `route-session-ask-through-agent-router` Change remains read-only evidence.

## Impact

- **Code:** shared Router V2 consumer/job utilities; session ask runner/domain capabilities; handoff extraction; auto-title generation and orchestration.
- **Tests:** replace V1/direct-dispatch mocks with deterministic V2 service/job fixtures; add no-direct-dispatch, private-capability, owner/cancellation, structured-output, completion, and compatibility coverage.
- **Metadata/docs:** advertise Service V2 consumption and document Router-owned target selection plus compatibility behavior.
- **Operations:** source-only local migration; no active package/configuration mutation in this Change.

## Risks

- IPC capability adaptation could change tool results; mitigate by wrapping the same Pi read-only tools and existing domain functions, then assert exact result semantics.
- A structured tool might not be called; fail the consumer result rather than accepting assistant prose.
- Bulk/periodic auto-title work may outlive a session; bind every run to a signal/deadline and retain session-epoch guards.
- Service output/audit differs from V1 route audit; adapt only the redacted V2 inspection/audit fields needed by the compatible renderer.
- Large private prompts may hit Worker payload limits; preserve bounded context generation and cover failure as a normal Router job failure without fallback to direct execution.
