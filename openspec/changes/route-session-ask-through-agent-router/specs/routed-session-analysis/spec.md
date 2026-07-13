<!-- markdownlint-disable MD013 -->

# Routed Session Analysis Specification Delta

## ADDED Requirements

### Requirement: AC-001 The maintained fork has an auditable v0.8.0 baseline

The system SHALL record the upstream annotated tag and peeled commit, preserve the complete tagged source/test tree, match the published npm `0.8.0` session extension behavior before integration, normalize published version metadata explicitly, and keep the local repository free of unapproved remotes or Git history changes.

#### Scenario: A maintainer inspects the fork provenance

- **WHEN** the baseline and working tree are checked
- **THEN** `extensions/` matches installed npm `pi-sessions@0.8.0`, package metadata reports `0.8.0`, the peeled source commit is documented, and `git remote` is empty

### Requirement: AC-002 Router integration is narrow and reversible

The system SHALL depend on the sibling `pi-agent-router` package through its public API and SHALL isolate behavior selection behind an injectable session-ask runner seam while retaining a legacy runner for rollback.

#### Scenario: Router activation must be rolled back

- **WHEN** the default runner is switched back or the npm package is restored
- **THEN** target resolution, session navigation, tool parameters, and result rendering continue without copied Router-owned policy code

### Requirement: AC-003 Router input is minimized and private execution data stays local

The system SHALL submit only a versioned task contract with a minimized question summary, aggregate session metrics, hard requirements, sensitivity, and budgets to Router; raw entries, JSONL, navigation map, project instructions, tool closures, and full execution prompt SHALL remain private to the selected executor attempt.

#### Scenario: Privacy instrumentation captures Router input

- **WHEN** `session_ask` routes a target session containing a sentinel secret
- **THEN** Router input and redacted events contain no raw entry body, execution prompt, AGENTS.md body, or sentinel while declaring sensitive data and aggregate metrics

### Requirement: AC-004 Child target selection never inherits foreground state

The system SHALL use only explicitly configured Router/candidate executor-model-thinking targets and SHALL never use `ctx.model` or the foreground thinking level as an implicit child fallback.

#### Scenario: The root session uses sol at max

- **WHEN** root `session_ask` executes with foreground `openai-codex/gpt-5.6-sol@max`
- **THEN** Router and child attempts use their configured targets, no child attempt uses `max` unless explicitly admitted, and missing config fails closed

### Requirement: AC-005 Execution and fallback are bounded and safe

The system SHALL create a fresh sterile Pi session per candidate attempt, propagate caller cancellation, enforce Router/per-attempt/overall deadlines and attempt caps, and advance only on classified technical/read-only output-contract failures.

#### Scenario: First target times out and second succeeds

- **WHEN** an approved first candidate exceeds its attempt deadline and a second approved candidate returns valid structured output
- **THEN** exactly two fresh sessions run, the second result is returned, fallback is audited, and no foreground/unapproved model executes

#### Scenario: The caller cancels or a normal result arrives

- **WHEN** cancellation occurs or a result satisfies the output contract
- **THEN** execution stops without another candidate or subjective quality rerun

### Requirement: AC-006 Existing session-analysis semantics remain compatible

The system SHALL preserve session id resolution, index/search availability behavior, session map and entry reads, evidence-first instructions, `provide_results`, answer/relevantFiles/debugSessionPath content, cancellation error behavior, and collapsed/expanded answer rendering.

#### Scenario: A routed question needs session evidence

- **WHEN** the selected child searches and reads the target session before calling `provide_results`
- **THEN** the caller receives the same answer and relevant-file semantics as npm `0.8.0`, with existing session tools and regressions passing

### Requirement: AC-007 Routing is visible without leaking session content

The system SHALL show compact progress/audit details containing selected executor/model/thinking, decision source, elapsed time, health/fallback state, and stable failure classes, with expanded candidate/attempt details and no raw session body.

#### Scenario: A technical fallback occurs

- **WHEN** the first routed attempt fails safely and a later attempt succeeds
- **THEN** partial progress remains bounded, collapsed output shows the successful route and fallback count, expanded details show target/failure classes, and no sentinel session content appears
