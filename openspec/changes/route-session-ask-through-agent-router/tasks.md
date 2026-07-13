<!-- markdownlint-disable MD013 -->

# Implementation Tasks

> Every task uses a stable ID, maps to acceptance criteria, and is checked only after its stated verification succeeds.

## 1. Baseline and Integration Seam

- [x] T001 [AC-001] [AC-002] Verify and document upstream `v0.8.0` tag object/peeled commit, byte-compare tagged `extensions/` with installed npm `0.8.0`, normalize only root package/lock version metadata, initialize/select/strict-validate this Change, and confirm `git remote` remains empty.
- [x] T002 [AC-002] Add the sibling `pi-agent-router` dependency plus a narrow typed injectable session-ask runner seam with the current legacy runner as default; run focused typecheck/tests proving no behavior change.

## 2. Routed session_ask

- [x] T003 [AC-003] [AC-004] [AC-005] Implement minimized TaskContract construction, private fresh-attempt payload/tool factories, output-contract validation, AgentRouterRuntime/Pi event-bus execution, and remove all foreground model/thinking inheritance from the routed path.
- [x] T004 [AC-005] [AC-006] [AC-007] Switch the production default to the routed runner; preserve target/navigation/search/read/provide-results/result/render/cancellation behavior and add compact progress/audit details with focused fake-runtime tests.

## 3. End-to-End, Documentation, and Review

- [x] T005 [AC-001] [AC-003] [AC-004] [AC-005] [AC-006] [AC-007] Run existing regressions plus disposable fake-provider and real Pi integration proving root-max independence, Router-input privacy, timeout→fallback success, no-config bounded failure, cancellation, search/read compatibility, and rollback runner compatibility; record exact evidence.
- [ ] T006 [AC-001] [AC-002] [AC-003] [AC-004] [AC-005] [AC-006] [AC-007] Document sibling install/config/Doctor, baseline provenance, privacy/deadline/fallback semantics, maintenance/update, activation/rollback, then create the review packet, run strict OpenSpec/workflow doctor/LSP/Lens/npm audit/package-load checks, and leave human acceptance pending.

## 4. Mandatory Router Service and Local Package Replacement

- [x] T007 [AC-008] Add typed service discovery consumption to session_ask and require exactly one compatible configured Router provider; remove direct production runtime construction while retaining explicit injected test seams.
- [x] T008 [AC-009] Re-run private task/payload, root-max, cancellation, output-contract, and actual timeout-to-fallback integration through the service host.
- [x] T009 [AC-010] Back up real settings, explicitly write the reviewed Router starter, replace npm pi-sessions with the local Router-dependent package while preserving filters/unrelated settings, and verify real package/RPC service behavior plus rollback evidence.
- [x] T010 [AC-011] Add public fork/package metadata, explicit official provenance and `UPSTREAM.md`, sibling clone/install instructions, fork-safe Node 24 CI, npm-private metadata, and remove/replace inherited npm-release automation.
- [ ] T011 [AC-011] Configure repository-local author identity and official `upstream`, establish `main` from the recorded official baseline, create/push public `LovelyLoong/pi-sessions`, and verify fresh public sibling clones plus disposable offline Pi Router/`session_ask` registration.

## Dependencies and Checkpoints

- T001 precedes all product integration changes; T002 precedes T003/T004.
- T003 precedes the production-default switch in T004; T004 precedes disposable end-to-end T005.
- T005 evidence precedes final documentation/review T006.
- T007 precedes service-backed E2E T008; T008 precedes explicit local activation and rollback verification T009.
- T009 precedes public-fork preparation T010; T010 precedes initial commit/push and fresh-clone verification T011.
- Public GitHub `main` commits/remotes/pushes for `LovelyLoong/pi-agent-router` and `LovelyLoong/pi-sessions` are explicitly authorized with repository-local noreply identity. No task may modify installed npm files, publish npm, create Releases/tags, force-push/rewrite public history, or silently activate unverified behavior.
- After each independently verifiable slice, update tasks, evidence, and handoff, then continue to the next dependency-ready task unless an explicit stop predicate applies. A checkpoint alone is not a stop condition.
