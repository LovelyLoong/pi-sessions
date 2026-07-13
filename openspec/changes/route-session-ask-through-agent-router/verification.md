<!-- checkpoint-id: be204eb5-cabf-434e-a13a-b4ce357e1910 -->
# Verification Ledger

Allowed statuses: `unverified`, `passed`, `failed`, `blocked`, `deferred`.
Only `passed` counts as complete. Every `passed` row requires concrete evidence.

| Criterion | Status | Evidence | Verified At |
| --- | --- | --- | --- |
| AC-001 | passed | v0.8.0 tag object 66ee8ba6… peels to ebf9bf7…; tagged extensions byte-match installed npm 0.8.0; package/lock 0.8.0; strict validation/LSP/lint/typecheck/audit pass; git remote count 0. | 2026-07-12T18:45:20.709Z |
| AC-002 | passed | package.json consumes sibling pi-agent-router public exports; SessionAskRunner/createSessionAskExtension injection remains; createLegacySessionAskExtension and 13 focused tests verify explicit rollback registration plus unchanged legacy target/navigation/result paths. | 2026-07-12T19:32:40.960Z |
| AC-003 | passed | routed test serializes TaskContract and proves RAW_SESSION_SENTINEL, raw entry body, and foreground state are absent while the private session_read tool closure alone retrieves the sentinel; Router redaction tests remain green in 51-test check. | 2026-07-12T19:32:40.960Z |
| AC-004 | passed | focused test supplies root openai-codex/gpt-5.6-sol@max yet routed result uses configured gpt-5.4-mini@medium; TaskContract contains no max/sol state and missing config fails closed. | 2026-07-12T19:32:40.960Z |
| AC-005 | passed | test/session-ask.routed.integration.test.ts uses actual AgentRouterRuntime/PiSdkExecutor with 40ms attempt budget and two configured candidates: mini is deadline-aborted/classified timeout/disposed, fresh luna privately reads evidence and returns valid structured output, fallbackCount=1; cancellation/no-config cases and Router safe-retry tests also pass. | 2026-07-12T19:52:10.540Z |
| AC-006 | passed | legacy/navigation/routed session_ask suites pass 13 tests covering exact target resolution, branch reads, private session_search/session_read/provide_results, answer/relevantFiles/debug path capture, updates, rendering, and cancellation propagation. | 2026-07-12T19:32:40.960Z |
| AC-007 | passed | focused result test verifies compact successful target/fallback audit in final output and expanded Candidates/Attempts with timeout class; routed task/audit remains free of the sentinel. | 2026-07-12T19:32:40.960Z |
| AC-008 | passed | Production session_ask uses requireConfiguredAgentRouterService, has no direct AgentRouterRuntime construction, and missing service fails before child execution. | 2026-07-13T03:02:54.820Z |
| AC-009 | passed | Actual registered service host executes mini timeout to fresh luna success while sentinel remains private; focused and full 27-file/163-test checks pass. | 2026-07-13T03:02:54.820Z |
| AC-010 | passed | Current settings select local Router plus the four-extension local pi-sessions source and contain no active npm entry; unrelated settings compare equal; fresh Pi package metadata and an independent verifier proved local sources, exactly one configured service, and session_ask with no extension errors; backup and untouched npm 0.8.0 remain reversible. | 2026-07-13T03:33:19.765Z |
| AC-011 | passed | LovelyLoong/pi-sessions main 70c95c6 descends from official ebf9bf7 via custom 9417aa8; CI 29224233130 passes after installing both siblings; latest clean public clones pass 9/56 and 27/163 with zero audits; disposable offline exactly-one Router/session_ask verification passes with no max/stderr/extension errors/paid requests; npm publication is blocked. | 2026-07-13T04:42:49.289Z |

## Verification Notes

- Developer explicitly confirmed the cross-repository Router MVP, real activation, and public GitHub source commits/remotes/pushes under `LovelyLoong` with repository-local noreply identity. npm publication, Releases/tags, force pushes, and paid publication verification remain unauthorized.
- Baseline provenance may verify AC-001 from source/diagnostic evidence; routed behavioral criteria remain unverified until focused or end-to-end checks exercise the fork.
- Baseline full Vitest passed 147/157: nine deterministic pre-existing Windows path-separator/repo-match failures remain; the one full-run auto-title timeout passed 5/5 in isolation. This debt is tracked for the final full-suite slice and is not Router regression evidence.
- Human acceptance remains separate from automated verification and strict OpenSpec validation.

- 2026-07-12T18:45:20.709Z: checkpoint 75cfddf2-d9f7-4685-8c98-2926b603ad0d — Established and verified the local published pi-sessions@0.8.0 baseline, initialized/selected/strict-validated the routed-session Change, recorded tag/package provenance, kept Git remotes empty, and classified pre-existing Windows regression debt.

- 2026-07-12T18:50:30.941Z: checkpoint 5e28436f-9654-499b-bc2a-6e3d5f445de0 — Added and verified the sibling pi-agent-router file dependency and reversible typed SessionAskRunner/createSessionAskExtension seam while retaining legacy runSessionAskAgent as the production default.

- 2026-07-12T19:23:59.947Z: checkpoint 5ad580d5-ef02-44d1-9012-bb9fac1869be — T003 verified: routed session_ask now constructs minimized sensitive TaskContract metadata, creates private fresh payload/tool closures, validates structured output, uses AgentRouterRuntime/Pi event events, and ignores foreground model/thinking state.

- 2026-07-12T19:32:40.960Z: checkpoint 5e83d89c-7f94-4537-a58a-57724d3b03c4 — T004 verified and adaptive T300 closed: production session_ask now defaults to configured routed execution, preserves explicit injected/legacy rollback, propagates cancellation, fails closed without config, and renders compact/expanded route audit details.

- 2026-07-12T19:52:10.540Z: checkpoint b2f00d3a-e884-43c4-905a-b17f3b83afab — T005 verified: actual cross-package AgentRouterRuntime/PiSdkExecutor execution timed out and aborted a fresh mini attempt, returned valid structured output from a fresh luna attempt, preserved private session tools/debug path, emitted safe audit, and passed full regressions, audits, disposable package install/RPC load, setup, and static Doctor.

- 2026-07-12T20:13:17.203Z: checkpoint d81706cd-e4eb-4cc1-9d57-34900f4b8e2a — All 7 product criteria and T001-T005 are verified; final integration/maintenance/rollback docs and review packet are complete. T006 remains unchecked only because workflow Doctor cannot establish a required coordinator lease in an intentionally uncommitted repository with no HEAD, and commits are unauthorized.

- 2026-07-13T03:02:54.820Z: checkpoint 8d24d490-2844-41d0-bc4b-8ded018bab29 — Local pi-sessions now requires the mandatory configured Router service and preserves private task/payload, root-max independence, cancellation, output, audit, and actual timeout fallback through the host.

- 2026-07-13T03:30:46.947Z: T009/AC-010 activation evidence — Real package selection now uses the filtered local fork and one local Router, fresh Pi verified exactly one configured provider plus `session_ask`, and the original filtered npm entry remains recoverable from the atomic backup. Existing foreground processes require restart/reload; paid routed-answer acceptance remains separate.

- 2026-07-13T04:37:25.881Z: T010/T011/AC-011 publication evidence — Public maintained-fork history/provenance, personal origin plus fetch-only official upstream, npm-publication safeguards, SHA-pinned sibling CI, LF portability, latest clean sibling clone checks, and disposable offline Router/`session_ask` registration pass.

- 2026-07-13T04:41:19.105Z: Final governance evidence — An explicit coordinator maintenance Pi process reported `coordination: coordinator`, `Workflow doctor: healthy.`, and `coordination: released` from the committed main worktree. T006 can close; all 11 criteria and all implementation/review tasks have evidence.

- 2026-07-13T03:33:19.765Z: checkpoint 4817ac38-11a0-41c1-b5b2-3ebe5b78d996 — T009/AC-010 verified: real settings atomically replaced active npm pi-sessions with the filtered local Router-dependent fork, fresh Pi proved one configured Router provider and session_ask registration, and rollback remains intact.

- 2026-07-13T04:04:19.164Z: checkpoint f9de57b7-21d1-47e8-abf7-84efa5c7b027 — T010/T700 verified: the fork is public-clone ready with exact official v0.8.0 provenance, UPSTREAM.md preservation workflow, npm-private metadata, inherited npm release removal, upstream-sync safeguards, sibling CI, 27/163 checks, zero audit, and strict OpenSpec.

- 2026-07-13T04:42:49.289Z: checkpoint be204eb5-cabf-434e-a13a-b4ce357e1910 — Public maintained-fork publication is complete: all 11 criteria and T001-T011 pass; main 70c95c6 retains official v0.8.0 ancestry/provenance, safe upstream workflow and npm safeguards, successful sibling CI, clean clone checks, offline Router/session_ask verification, and healthy coordinator Workflow Doctor.
