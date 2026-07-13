# AGENTS.md

`pi-sessions` exists to make prior work in the pi coding agent discoverable and useful. It acts as some form of "memory" across sessions, enabling one session to learn from other sessions through a combination of tools and bookkeeping. It also provides some session management capabilities to make it easier and more ergonomic to work across sessions. This primarily takes shape in the form of the following features:

- indexing of all session data in a searchable FTS5 SQLite database, and providing pi and the user with a tool to search it
- instead of simply loading the session into context, enable pi to ask a session questions and get targeted answers
- auto-authoring a title for every session as a high-level summary of what is within that session
- handing off a task to a new session; instead of simply starting a new session from blank, or compacting, start a new session with specific instructions and context that comes from the previous session

## Project context

See @CONTEXT.md for project vocabulary.

## Ethos

This originally started as inspiration from the Amp coding agent, which at one point offered similar versions of these tools: session search/ask, handoffs, titles. It has since evolved to encompass my ideas of how we can expand beyond the scope of a single session. To talk through some of those:

- As models have gotten better, they have actually been able to work well even across compactions. So I can continue on the same task for extended periods of time with success. However, there are times when I genuinely want to start a NEW task, or maybe I want to spin off a side task that is tangential but not directly involved in my current one. That is where I find value in the handoff: there is context within this session that is relevant to a new task, so let's make sure to impart that information so that the new session starts off with the best source of information
- It seems straightforwardly obvious to me that some of the most useful information in an agent-driven codebase are the sessions themselves. Obviously, the code is quite important, but the reason why that code is written is equally if not more important, and being able to surface that information allows for more informed decisions.

## Core principles

- Build on pi-native concepts, types, and extension APIs where available; read pi source when helpful
- Keep clear abstraction between features, utilizing the shared folder for overlap
- Prioritize ergonomics of the exposed interaction surface over internal implementation

## Code style

See @DEV.md for code style and development commands.

<!-- pi-repo-workflow:start -->
## Repository Workflow

The developer's natural-language request is the normal interface. Before product mutation:

1. Restore state with `workflow_status` when needed; do not ask for facts already stored.
2. Before choosing a tier or implementation, iteratively discover the real pain point, core value, intended experience, material decisions, and success signals. Ask one focused material question per round and let each answer reshape the next.
3. Present a shared-understanding synthesis and obtain explicit confirmation, correction, or delegation; then call `workflow_prepare`. Runtime, not file count, enforces the minimum governance floor.
4. Separate desired outcome from proposed approach and test blocking technical assumptions.
5. Treat Quick/Standard/Heavy as minimum governance and persistence presets, not fixed solution strategies; preserve safe alternative exploration.
6. Never guess between multiple durable Changes or initialize OpenSpec without explicit consent.
7. Execute one bounded hypothesis at a time; branch or replan when evidence disagrees, stop at budget, and record only outcome-proven replacements as durable Pivots.
8. Finish Quick work with `workflow_complete`; checkpoint each verified Standard/Heavy slice with `workflow_checkpoint`, then continue to the next dependency-ready task unless an explicit stop predicate applies. A checkpoint alone never ends the run.
9. Before presenting Standard/Heavy work as complete, create a repository-tracked human review packet and mark it review-ready until the developer explicitly accepts it.
10. Treat only evidence-backed `passed` criteria as verified; verification is not human acceptance. Do not store raw chat, secrets, large logs, or hidden reasoning, and do not alter Git history or branches without explicit authorization.

Use slash commands only as manual recovery or diagnostic entry points.
<!-- pi-repo-workflow:end -->
