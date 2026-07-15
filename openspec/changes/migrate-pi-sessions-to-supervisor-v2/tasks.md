<!-- markdownlint-disable MD013 -->

# Implementation Tasks

> Check a task only after its mapped criteria have concrete verification evidence. Automated checks are not human acceptance.

## 1. Planning and Shared V2 Boundary

- [x] T001 [AC-001] Create/select/strict-validate this durable Change, record feasibility and affected dispatch paths, prepare a Standard execution permit, and preserve the completed V1 Change as read-only history.
- [x] T002 [AC-001] [AC-005] Implement the injectable configured Service V2 resolver, bounded owner-bound descriptor/stream helpers, read-only tool capability adapter, and redacted compatibility audit mapping with focused tests.

## 2. Workload Migrations

- [x] T003 [AC-002] Migrate `session_ask` to a V2 full-Agent job with private workspace/session/result capabilities, compatible progress/output/rendering/cancellation, and remove all executable/exported direct-Agent and Service V1 ask paths.
- [x] T004 [AC-003] Migrate handoff extraction to a V2 full-Agent job with private read-only workspace tools and structured context capture while preserving draft/session/command behavior and cancellation.
- [x] T005 [AC-004] Migrate manual, periodic, and bulk auto-title generation to V2 completion jobs while preserving prompts, normalization, timeout/failure/state/UI behavior and removing direct completion dispatch.

## 3. Compliance, Regression, and Handoff

- [x] T006 [AC-005] [AC-006] Prove all three workloads are owner-bound, bounded, process-isolated, cleanup-gated, private, and fail closed; run focused/full tests, LSP, protected-source lint verification, audit, strict OpenSpec, UTF-8/diff, and residue checks.
- [x] T007 [AC-006] Update package/docs and the global Supervisor ledger with exact local evidence, create local commits only, prepare the developer review handoff, and leave human acceptance, activation, push, merge, and publication pending.

## Dependencies and Stop Conditions

- T001 precedes every product edit; T002 precedes T003-T005.
- T003, T004, and T005 are implemented sequentially in that order by one Agent.
- T003-T005 all precede T006; T006 precedes T007.
- Stop on a Router V2 contract gap that would require bypassing Service V2, leaking private payloads into public metadata, weakening cancellation/cleanup, or modifying active configuration.
- Do not begin T110 or any later global Supervisor task without new explicit authorization.
- No push, merge, publication, paid probe, tag, Release, `main` mutation, global settings mutation, attestation/cutover, or history rewrite is authorized.
