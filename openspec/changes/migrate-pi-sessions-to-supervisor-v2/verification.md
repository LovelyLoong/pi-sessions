<!-- checkpoint-id: df3a9911-e879-424d-903d-ce08f1151532 -->
# Verification Ledger

Allowed statuses: `unverified`, `passed`, `failed`, `blocked`, `deferred`.
Only `passed` counts as complete. Every `passed` row requires concrete evidence.

| Criterion | Status | Evidence | Verified At |
| --- | --- | --- | --- |
| AC-001 | passed | Package-wide Router compliance scanner finds zero direct Pi Agent/completion findings; all ask/handoff/title sources use shared configured Service V2, full-agent/full-agent/completion respectively; no Service V1 require, local Router runtime, or executable legacy fallback remains; focused and full tests pass. | 2026-07-15T03:06:45.266Z |
| AC-002 | passed | Node 24 TypeScript clean; 5 focused files/23 tests pass private session_read/provide_results, descriptor privacy, owner/signal, cancellation, missing capture/service, output and rendering; static ask scan finds no direct Agent, Service V1, local runtime, or legacy fallback; 10 files Biome-clean/byte-identical. | 2026-07-15T02:33:45.023Z |
| AC-003 | passed | Node 24 TypeScript clean; 9 focused handoff/shared files/66 tests pass V2 descriptor/privacy/capabilities, structured normalization/draft, no foreground model, missing capture, cancellation, command/extension/lineage/picker/refs/review/spawn; static source scan finds no direct/V1/local Router dispatch; T004 files Biome-clean/byte-identical. | 2026-07-15T02:40:47.424Z |
| AC-004 | passed | Node 24 TypeScript clean; 7 auto-title/shared files/42 tests pass completion descriptors, private prompt/current-title behavior, no resolved-model requirement, manual/periodic/bulk priorities, error/empty/deadline, shutdown cancellation, state/settings/UI; package-wide source scan finds no direct Agent/completion, Service V1 require, or local runtime dispatch; T005 files Biome-clean/byte-identical. | 2026-07-15T02:54:43.529Z |
| AC-005 | passed | Descriptor-validating fixtures and 31 focused tests prove opaque session owners, caller/session signals, finite deadlines, process isolation, ephemeral retention, exact capability manifests, private metadata separation, terminal cleanup gates, cancellation, and no Worker/temp residue; exact Node 24 full 29-file/177-test run passes. | 2026-07-15T03:06:45.266Z |
| AC-006 | passed | Strict durable Change has 7/7 tasks; package/operations/upstream/design/review docs cover all three V2 workloads, privacy, lifecycle, deferred T113 activation and rollback; implementation/docs commit 82a7af7c4d1a5e66501ed93f3b5d74861da7c967 and Router T109 ledger commit 5d21a9d are local; full 29-file/177-test, focused 31-test, TypeScript, 102-file Biome stdin, zero-audit, strict OpenSpec/diff, compliance and residue evidence recorded; human acceptance/remotes/config remain pending. | 2026-07-15T03:17:00.195Z |

## Verification Notes

- The completed `route-session-ask-through-agent-router` Change is historical V1 evidence and is not modified by this Change.
- Real active-package audit, attestation, backup, and cutover remain T113.
- No paid provider request, push, merge, publication, tag, Release, `main` mutation, global settings mutation, or human acceptance is authorized or claimed.

- 2026-07-15T02:15:38.493Z: checkpoint fe9f91e4-ac53-4665-8e6b-2d772f85dac6 — T001 planning authority verified: the new T109 Change strict-validates, affected direct dispatch paths and V2 feasibility are recorded, and a Standard permit is active with no diagnostics.

- 2026-07-15T02:23:26.998Z: checkpoint 0cb865dc-f390-479e-8641-ba2d75b61255 — T002 verified: a tested shared Service V2 boundary now owns configured discovery, opaque owner/deadline descriptors, cancellation signals, private read-only capabilities, stream cleanup gates, typed errors, and compatible redacted route evidence.

- 2026-07-15T02:33:45.023Z: checkpoint a2ed6fc2-c78f-4a27-b64e-417144dcde56 — T003 verified: session_ask now submits one owner-bound process-isolated V2 full-Agent job, keeps workspace/session/result tools in private parent capabilities, preserves structured output/progress/rendering/cancellation, and has no executable direct/V1 fallback.

- 2026-07-15T02:40:47.424Z: checkpoint 457326df-942b-4df9-898f-6f6d8535b5bf — T004 verified: handoff extraction now runs as one bounded owner-bound V2 full-Agent job with private read/grep/find/ls/create_handoff_context capabilities, Router-only target selection, structured capture, compatible draft/command flows, and cancellation.

- 2026-07-15T02:54:43.529Z: checkpoint ebc3fed3-f541-4a29-b665-5ba16ccc2061 — T005 verified: manual, periodic, bulk, and lifecycle-cancelled auto-title work now uses bounded owner-bound V2 completion jobs with private prompts, Router-only target authority, existing normalization/state/UI behavior, and no direct completion fallback.

- 2026-07-15T03:06:45.266Z: checkpoint 95fc2698-182a-432c-a46e-deaf5e930fea — T006 verified: all three workloads are Service V2-only, descriptor-valid, owner-bound, bounded, process-isolated, private-capability/completion jobs whose results are cleanup-gated; full 177-test and compliance/audit/OpenSpec/UTF-8/residue gates pass under Node 24.

- 2026-07-15T03:17:00.195Z: checkpoint df3a9911-e879-424d-903d-ce08f1151532 — T007 complete and T109 review-ready: all six criteria and seven tasks have evidence; pi-sessions implementation/docs commit 82a7af7 and Router ledger commit 5d21a9d are local only; human acceptance, push, activation, and T110 remain pending.
