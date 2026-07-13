<!-- markdownlint-disable MD013 -->

# Change Proposal: Route session_ask Through Agent Router

## User Intent

Maintain a local `pi-sessions@0.8.0` fork whose `session_ask` tool preserves evidence-first session navigation and its public answer shape while delegating child model/thinking selection and bounded execution to the independent `pi-agent-router` package. The child must never inherit the foreground model or thinking level, and rollback to the pinned npm package must remain straightforward.

## Why

The published `session_ask` implementation chooses an explicitly configured ask model when present and otherwise falls back to `ctx.model`; its thinking level similarly falls back to the foreground level. It then awaits up to three prompts without a total execution deadline. A real request inherited `openai-codex/gpt-5.6-sol` at `max` and remained on `Working` for 12 minutes 37 seconds. The Router package now supplies configured-only admission, dedicated dynamic ranking, linked deadlines, safe fallback, health, and audit contracts; this fork is the first production caller that must prove those contracts preserve existing session-analysis behavior.

## Scope

### In Scope

- Establish the maintained `LovelyLoong/pi-sessions` fork from upstream annotated tag `v0.8.0` (commit `ebf9bf7aa06e7210f145eb53e29a33ad50f0d0be`) with published npm baseline metadata `0.8.0`, personal `origin`, official `upstream`, and repository-local OpenSpec workflow.
- Add a local `pi-agent-router` dependency and a narrow injectable `session_ask` runner seam before changing behavior.
- Build a minimized read-only `TaskContractV1` from question/session aggregate metadata while keeping raw session entries, navigation data, project instructions, and execution prompt private to the selected executor.
- Replace foreground model/thinking inheritance with `AgentRouterRuntime`, fixed Router targets, approved candidate models/thinking levels, fresh bounded Pi sessions, output-contract validation, and classified fallback.
- Preserve `session_search`, `session_read`, evidence-first instructions, `provide_results`, answer/relevant-file/debug-path output, rendering, cancellation, and session id resolution.
- Add compact route progress/audit details without exposing raw target-session content.
- Add focused unit/integration tests and document local installation, upstream baseline, maintenance, and rollback.
- Publish the fork and Router as public Git-only sibling repositories, prevent accidental publication under the official npm name, and prove fresh GitHub clones install/check/register one Router service plus `session_ask` without paid requests.

### Non-Goals

- Copying session indexing, lineage, search, navigation, or rendering ownership into `pi-agent-router`.
- Changing `session_search`, handoff, messaging, indexing, auto-title, or hook behavior.
- Adding Claude Code, Codex CLI, local-model adapters, subjective answer scoring, or self-iteration to this fork.
- Automatically creating Router configuration, admitting unconfigured models, or falling back to the foreground Agent.
- Publishing to npm, creating GitHub Releases/tags, force-pushing, or running paid publication verification. Public `main` commits and pushes to the confirmed personal repositories are explicitly authorized.

## Capabilities

### New Capabilities

- `routed-session-analysis`: Configured, bounded, auditable child execution for `session_ask` through `pi-agent-router`.
- `maintained-fork-portability`: Auditable official provenance, upstream sync safeguards, Git-only distribution, sibling CI, and clean-clone verification.

### Modified Capabilities

- `session-ask`: Preserve its public interaction and evidence navigation while replacing direct foreground-coupled Agent execution.

## Constraints and Assumptions

- Node.js 24, Pi 0.80.x, `pi-sessions@0.8.0`, and local `pi-agent-router@0.1.0` are the initial compatibility baseline.
- The upstream `v0.8.0` source tree reports `0.6.0` in repository package metadata, while its `extensions/` tree is byte-identical to the installed npm `0.8.0`; this fork normalizes only root package/lock version metadata to published `0.8.0` before integration changes.
- `~/.pi/agent/agent-router.json` remains the sole target-admission authority. Missing/invalid config fails closed with setup/Doctor guidance.
- Router judgment receives only minimized task metadata. Raw session JSONL and generated execution prompts remain local to fresh executor attempts.
- The current installed npm `pi-sessions@0.8.0` remains available as the rollback target.
- Repository-local Git author identity is `可爱的龙 <54889641+LovelyLoong@users.noreply.github.com>`; global Git identity remains unchanged.

## Impact

- **Code:** `extensions/session-ask.ts`, `extensions/session-ask/agent.ts`, a narrow runner/routed-agent module, settings compatibility, tests, and package metadata.
- **APIs / Schemas:** Internal injectable runner seam plus route details added compatibly to tool details; public tool parameters and answer content remain compatible.
- **Dependencies / Operations:** Local `file:../pi-agent-router` dependency, explicit Router config/Doctor prerequisite, local fork installation, and documented npm rollback.

## Risks

- Fork drift from upstream; mitigate with pinned tag/commit provenance, a narrow diff, regression tests, and maintenance notes.
- Router or candidate outage; mitigate with fixed Router backup, static configured priority, classified bounded fallback, and fail-closed diagnostics.
- Session content leakage into routing telemetry; mitigate by strict task/payload separation, redacted sinks, and sentinel privacy tests.
- Repeated large-session reads after fallback; mitigate with at most three fresh attempts, per-attempt/overall deadlines, and technical/output-contract-only retries.
- Public behavior regression; mitigate with existing test suite plus focused target resolution, search/read tool, structured result, rendering, and cancellation tests.
