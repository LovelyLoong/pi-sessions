<!-- markdownlint-disable MD013 -->

# Technical Design: Routed session_ask Integration

## Context and Repository Orientation

The fork is sourced from upstream annotated tag `v0.8.0` (tag object `66ee8ba6ee19592aaf742927a2eadc69109077b8`, peeled commit `ebf9bf7aa06e7210f145eb53e29a33ad50f0d0be`). The tagged `extensions/` tree is byte-identical to the installed npm `pi-sessions@0.8.0`; upstream repository metadata remained at `0.6.0`, so root package and lock metadata are normalized to published version `0.8.0`. The maintained repository is published from personal `origin` `LovelyLoong/pi-sessions` and tracks official `thurstonsand/pi-sessions` as `upstream`.

`extensions/session-ask.ts` resolves the target, emits progress, calls `runSessionAskAgent()`, and renders the result. `extensions/session-ask/agent.ts` owns navigation data, `session_search`, `session_read`, `provide_results`, the sterile resource loader, and direct AgentSession creation. Current model resolution falls back to `ctx.model`, thinking falls back to `pi.getThinkingLevel()`, and up to three prompts share one unbounded session.

`pi-agent-router` now exports `AgentRouterRuntime`, `OutputContractRegistry`, `PiSdkExecutionPayload`, `PiEventBusRouteSink`, task/route contracts, passive health, and compact audit records. The integration must use these public seams and leave all session-domain behavior in this repository.

## Goals / Non-Goals

**Goals:**

- Remove all foreground model/thinking inheritance from `session_ask`.
- Keep the Router input minimized and the full session execution payload private.
- Use fresh Pi sessions and linked configured deadlines for each approved candidate attempt.
- Preserve existing tools, navigation, structured result, cancellation, output, and rendering.
- Add route progress/details and reliable rollback with a narrow injectable seam.

**Non-Goals:**

- Moving indexing/navigation into Router, changing other extensions, or introducing quality evaluation/self-learning.
- Modifying the installed npm package in place.
- npm publication, GitHub Releases/tags, force pushes, or destructive history rewrites. Public personal-repository commits and pushes are authorized.

## Decisions

### D-001: Preserve an injectable session-ask runner boundary

- **Decision:** Introduce a small `SessionAskRunner` request/result interface and a factory or dependency seam used by `session-ask.ts`. Keep the existing direct implementation available as a legacy runner while making the routed runner the default only after focused tests pass.
- **Rationale:** The seam enables deterministic fake-runtime tests and one-line rollback without duplicating target resolution or UI code.
- **Alternatives considered:** Rewrite the tool registration around Router (too broad); patch `runSessionAskAgent()` in place with hard-coded globals (difficult to test/rollback).
- **Related criteria:** AC-001, AC-002, AC-007.

### D-002: Reconstruct the published v0.8.0 baseline explicitly

- **Decision:** Use the full upstream `v0.8.0` tagged source at peeled commit `ebf9bf7...`, verify `extensions/` against installed npm `0.8.0`, normalize only package and root lock versions from stale `0.6.0` to `0.8.0`, and record that provenance in design/handoff.
- **Rationale:** The Git source supplies tests/docs omitted from npm while installed npm metadata supplies the published version identity.
- **Alternatives considered:** Copy only installed package files (loses tests/maintenance assets); clone with an origin remote (not authorized); pretend the stale repository version is 0.8.0 (not auditable).
- **Related criteria:** AC-001.

### D-003: Build a minimized task contract outside the private payload

- **Decision:** The routed runner sends task kind, minimized question summary, session entry/message/span counts, approximate bytes/tokens, read-only side-effect class, sensitive data class, required analysis/retrieval/structured-output capabilities, exact tool names, and bounded budgets to Router. Navigation map, raw entries, AGENTS.md content, search/read closures, and the full execution prompt exist only inside `createPayload()` after a target is selected.
- **Rationale:** Router needs semantic/aggregate evidence for ranking but does not need session bodies.
- **Alternatives considered:** Send the existing navigation prompt to Router (privacy/cost violation); omit all semantic goal text (weak dynamic ranking).
- **Related criteria:** AC-003, AC-004.

### D-004: Preserve session-domain tools and structured completion

- **Decision:** Reuse the existing navigation loader, search/read tool implementations, system prompt, and `provide_results` tool. Register `answer`/`relevantFiles` as `session-ask-result.v1` in `OutputContractRegistry`. Each payload builds new capture state and custom tool instances so attempts cannot share stale result state.
- **Rationale:** Session evidence semantics belong here, while Router owns only route/execution policy.
- **Alternatives considered:** Return final assistant text (breaks contract); move tools to Router package (ownership duplication); reuse one mutable capture across attempts (cross-attempt contamination).
- **Related criteria:** AC-003, AC-005.

### D-005: Create a fresh bounded Pi session per routed attempt

- **Decision:** Let `PiSdkExecutor` create a sterile in-memory AgentSession for every ranked target with the exact routed model/thinking level, existing read-only custom tools, and linked abort/deadline signal. Remove the internal three-prompt loop; missing `provide_results` is an output-contract failure eligible for the next approved target.
- **Rationale:** Fresh attempts avoid model/context contamination and make fallback timing predictable.
- **Alternatives considered:** Continue prompting the same session three times (original unbounded behavior); reuse session across models (state ambiguity).
- **Related criteria:** AC-004, AC-005.

### D-006: Keep fallback technical and fail closed

- **Decision:** Delegate retry classification to Router: unavailable executor/model, auth, rate limit/transport, timeout, and read-only output-contract failures may advance. Normal valid output ends execution. Caller cancellation, unknown failures, exhausted budgets, and any missing/invalid Router config stop without foreground fallback.
- **Rationale:** Prevent hidden cost loops and preserve user cancellation/safety.
- **Alternatives considered:** Quality reruns or foreground fallback (explicitly rejected).
- **Related criteria:** AC-004, AC-005.

### D-007: Add compatible route details and progress

- **Decision:** Keep existing content/answer/relevant-file fields; add optional route audit data to `SessionAskToolDetails`. Progress changes from generic reading to bounded routing/attempt messages. Collapsed rendering remains answer-focused and includes a compact route line; expanded rendering adds candidate/attempt details.
- **Rationale:** Dynamic behavior must be inspectable without breaking callers or flooding normal output.
- **Alternatives considered:** Silent routing (poor trust); change public answer schema (breaking).
- **Related criteria:** AC-006, AC-007.

### D-008: Require the loaded Router service in managed Pi execution

- **Decision:** Production `session_ask` uses the Router package's typed event-bus client to discover exactly one compatible configured service and delegates execution through that handle. It does not call `AgentRouterRuntime.create()` directly. Explicit injected service/runtime seams remain test-only, while external CLI consumers may use the Router library directly.
- **Rationale:** Direct imports reuse routing code but can create multiple runtime/health/lifecycle instances and cannot prove the global foundational package is installed. Mandatory discovery makes package dependency, version, configuration, and failure state observable and enforceable.
- **Alternatives considered:** Direct-runtime fallback (bypasses service host); legacy fallback (reintroduces foreground coupling); `globalThis` registry (unsupported lifecycle).
- **Related criteria:** AC-008, AC-009.

### D-009: Replace npm package selection atomically after explicit setup

- **Decision:** After tests pass, back up real settings, explicitly write the reviewed starter config, add the local Router package, and replace the filtered npm pi-sessions entry with the local fork while preserving unrelated settings and resource filters. Never load both package copies or edit installed npm files.
- **Rationale:** Source-only defaults and an unloaded service do not provide a usable dependency. Atomic replacement closes the operational gap and preserves immediate rollback plus existing session/index data.
- **Alternatives considered:** Keep source-only validation (not usable); auto-create/auto-install (surprising mutation); duplicate npm/local load (registration conflicts).
- **Related criteria:** AC-010.

### D-010: Publish a Git-only maintained fork with explicit upstream preservation

- **Decision:** Publish public `LovelyLoong/pi-sessions` on `main`, identify `thurstonsand/pi-sessions` and the exact npm/tag baseline, configure personal `origin` plus official `upstream`, mark npm metadata private, remove tag-triggered npm publication, and document a semantic update workflow that preserves the Router boundary. CI SHALL clone public Router as a sibling before `npm ci`.
- **Rationale:** The developer needs a reusable package on new computers and a safe official-update path without claiming or accidentally publishing the upstream npm name.
- **Alternatives considered:** Keep a local-only fork (not portable); publish npm under the official name (unsafe/unauthorized); copy only the Router patch outside the fork (loses tested session-domain ownership).
- **Related criteria:** AC-011.

## Interfaces and File Map

- `extensions/session-ask.ts`: Tool orchestration, dependency injection, progress, compatible details, route rendering.
- `extensions/session-ask/agent.ts`: Legacy direct runner retained for rollback; shared navigation/prompt/tool helpers may be extracted without semantic changes.
- `extensions/session-ask/runner.ts`: Small request/result/runner contract and default selection seam.
- `extensions/session-ask/routed-agent.ts`: Task construction, private payload factory, output contract, runtime call, route audit mapping.
- `extensions/shared/settings.ts`: Keep existing `sessions.ask` settings readable for rollback; routed mode no longer uses ask model/thinking as implicit target authority.
- `test/session-ask*.test.ts`: Existing regressions plus foreground-independence, privacy, timeout/fallback, result compatibility, and cancellation.
- `package.json` / `package-lock.json`: Published baseline version and local Router dependency.
- `docs/` / `README.md`: Local installation, Router prerequisite, baseline provenance, maintenance, rollback.

## Data, Control Flow, and Failure Handling

1. `session_ask` validates session id/question and resolves the target exactly as today.
2. It loads only aggregate navigation metadata needed to construct `TaskContractV1`; raw content remains local.
3. The runner discovers exactly one compatible configured Router service, which loads explicit config/health and builds configured candidates/judges from `ctx.modelRegistry`.
4. Hard filtering and dedicated Router ranking run on minimized metadata. Missing/invalid configuration or no candidate throws actionable setup/Doctor failure.
5. For each ranked target, `createPayload()` constructs fresh capture state, sterile resource loader, existing navigation/search/read/result tools, and the full private prompt.
6. `PiSdkExecutor` creates one fresh in-memory AgentSession with exact selected target and linked signal.
7. `provide_results` terminates the turn; `session-ask-result.v1` validates the captured object.
8. A safe classified failure updates health and may advance within configured attempts/overall budget. Cancellation or unsafe/terminal failure stops.
9. The tool returns the same answer/relevantFiles/debugSessionPath shape plus optional route audit details, and emits redacted events through Pi's bus.

No path sends raw target-session entry bodies, navigation prompts, or project instructions into Router input or audit telemetry. No path consults `ctx.model` or `pi.getThinkingLevel()` for child target selection.

## Risks / Trade-offs

- **Risk:** Fresh attempts repeat local navigation work.
  **Mitigation:** Navigation data is deterministic/local, attempts are capped, and only classified failures retry.
- **Risk:** Local `file:` dependency complicates installation.
  **Mitigation:** document exact sibling layout/install commands and retain npm rollback.
- **Risk:** Router output contract or config failure makes session_ask unavailable.
  **Mitigation:** fixed Router backup/static configured priority plus actionable fail-closed diagnostics; no unsafe implicit inheritance.
- **Risk:** Upstream updates conflict.
  **Mitigation:** narrow runner seam, pinned baseline provenance, focused diff/tests, and no copied navigation ownership.

## Migration, Rollback, and Recovery

Install dependencies in the sibling layout, explicitly create/validate `agent-router.json`, run static Doctor, and load this fork's extension paths. Do not alter existing session files or indexes. Activation changes only the `session_ask` execution path.

Rollback restores the installed npm `pi-sessions@0.8.0` package/extension configuration or switches the injectable default runner back to the retained legacy implementation. Router health cache is disposable; no transcript/index migration is needed. Config errors never mutate admission configuration.

## Open Questions

- Current distribution decision: public Git-only sibling repositories; npm publication and GitHub Releases require a separate reviewed change.
- Upstream `package.json` version drift is documented; every future maintenance cycle compares peeled tag source and published npm metadata and follows `UPSTREAM.md`.
- Deferred: routing other pi-sessions Agent features (auto-title/handoff) belongs to later changes after session_ask evidence.
