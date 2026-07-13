import type { ExtensionAPI, Theme, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { getKeybindings, type Keybinding, Text } from "@earendil-works/pi-tui";
import { type RouteAuditRecord, renderRouteAudit } from "pi-agent-router";
import { Type } from "typebox";
import { runSessionAskAgent } from "./session-ask/agent.ts";
import { createRoutedSessionAskRunner } from "./session-ask/routed-agent.ts";
import type { SessionAskRunner } from "./session-ask/runner.ts";
import {
  getSessionById,
  type SessionLineageRow,
  withSessionIndex,
} from "./shared/session-index/index.ts";
import { formatSessionTitleOrShortId, isExactSessionId } from "./shared/session-ui.ts";
import { loadSettings } from "./shared/settings.ts";

const COLLAPSED_ANSWER_PREVIEW_ROWS = 6;

interface SessionAskToolParams {
  session: string;
  question: string;
}

interface SessionAskRelevantFile {
  path: string;
  reason: string;
}

interface SessionAskToolDetails {
  answer?: string | undefined;
  debugSessionPath?: string | undefined;
  question?: string | undefined;
  relevantFiles?: SessionAskRelevantFile[] | undefined;
  routeAudit?: RouteAuditRecord | undefined;
  sessionId?: string | undefined;
  sessionName?: string | undefined;
  sessionPath?: string | undefined;
}

export interface SessionAskExtensionDependencies {
  runner?: SessionAskRunner;
}

function createSessionAskExecute(
  pi: ExtensionAPI,
  runner: SessionAskRunner,
  settings: ReturnType<typeof loadSettings>,
): ToolDefinition["execute"] {
  return async (_toolCallId, rawParams, signal, onUpdate, ctx) => {
    const params = rawParams as SessionAskToolParams;
    const sessionId = params.session.trim();
    if (!sessionId) throw new Error("session_ask requires a session id.");
    const question = params.question.trim();
    if (!question) throw new Error("session_ask requires a question.");

    const resolvedTarget = resolveSessionAskTarget(sessionId, settings.index.path);
    if (!resolvedTarget.resolved) {
      throw new Error(resolvedTarget.error ?? "Unable to resolve session id.");
    }
    const target = resolvedTarget.resolved;
    const progressDetails: SessionAskToolDetails = {
      question,
      sessionId: target.sessionId,
      sessionName: target.sessionName,
      sessionPath: target.sessionPath,
    };
    onUpdate?.({
      content: [{ type: "text", text: "Reading session..." }],
      details: progressDetails,
    });
    onUpdate?.({
      content: [
        {
          type: "text",
          text: formatSessionAskHeader(target.sessionId, target.sessionName, question),
        },
      ],
      details: progressDetails,
    });

    const agentResult = await runner({
      ctx,
      target,
      question,
      indexPath: settings.index.path,
      askSettings: settings.ask,
      thinkingLevel: pi.getThinkingLevel(),
      signal,
      onProgress: (message) => {
        onUpdate?.({
          content: [{ type: "text", text: message }],
          details: progressDetails,
        });
      },
    });
    if (signal?.aborted) throw new Error("Session ask was cancelled.");

    const answer = agentResult?.answer || "Could not determine an answer from the session.";
    const relevantFiles = agentResult?.relevantFiles ?? [];
    const details: SessionAskToolDetails = {
      answer,
      debugSessionPath: agentResult?.debugSessionPath,
      relevantFiles,
      sessionId: target.sessionId,
      sessionName: target.sessionName,
      sessionPath: target.sessionPath,
      question,
      routeAudit: agentResult?.routeAudit,
    };
    return {
      content: [
        {
          type: "text",
          text: [
            formatSessionAskHeader(target.sessionId, target.sessionName, question),
            formatSessionAskAnswer(
              answer,
              relevantFiles,
              agentResult?.debugSessionPath,
              agentResult?.routeAudit,
            ),
          ].join("\n\n"),
        },
      ],
      details,
    };
  };
}

const renderSessionAskResult: NonNullable<ToolDefinition["renderResult"]> = (
  result,
  { expanded, isPartial },
  theme,
  context,
) => {
  const details = result.details as SessionAskToolDetails | undefined;
  const content = result.content[0];
  if (content?.type !== "text") return new Text(theme.fg("error", "No session output"), 0, 0);
  if (context.isError) return new Text(theme.fg("error", content.text), 0, 0);
  if (isPartial) {
    const lines = [theme.bold(theme.fg("warning", "Reading session..."))];
    if (details?.sessionId || details?.sessionName) {
      const identity = formatSessionTitleOrShortId(details.sessionName, details.sessionId);
      lines.push(`title: ${theme.fg("accent", identity)}`);
    }
    if (details?.question) lines.push(theme.fg("muted", `prompt: ${details.question}`));
    return new Text(lines.join("\n"), 0, 0);
  }

  const answer = (details?.answer ?? "").trim() || "No answer generated.";
  const identity = formatSessionTitleOrShortId(details?.sessionName, details?.sessionId);
  const lines = [`title: ${theme.bold(identity)}`];
  if (details?.question) {
    lines.push(theme.fg("muted", `prompt: ${details.question}`));
    lines.push("");
  }
  if (details?.routeAudit) {
    lines.push(theme.fg("muted", renderRouteAudit(details.routeAudit, expanded)));
    lines.push("");
  }
  lines.push(...formatSessionAskAnswerPreview(answer, expanded, theme));
  return new Text(lines.join("\n"), 0, 0);
};

export function createSessionAskExtension(
  dependencies: SessionAskExtensionDependencies = {},
): (pi: ExtensionAPI) => void {
  return function sessionAskExtension(pi: ExtensionAPI): void {
    const settings = loadSettings();
    const runner = dependencies.runner ?? createRoutedSessionAskRunner({ events: pi.events });

    pi.registerTool({
      name: "session_ask",
      label: "Session Ask",
      description: "Interrogate a Pi session",
      promptSnippet: "Recall information, decisions, or reasoning from a Pi session by id",
      promptGuidelines: [
        "Use session_ask with focused questions rather than broad recap requests.",
      ],
      parameters: Type.Object({
        session: Type.String({
          description: "Bare UUID for the session",
        }),
        question: Type.String({
          description: "What to extract, verify, or explain from that session",
        }),
      }),
      execute: createSessionAskExecute(pi, runner, settings),
      renderResult: renderSessionAskResult,
    });
  };
}

export function createLegacySessionAskExtension(): (pi: ExtensionAPI) => void {
  return createSessionAskExtension({ runner: runSessionAskAgent });
}

const sessionAskExtension = createSessionAskExtension();
export default sessionAskExtension;

function resolveSessionAskTarget(
  sessionId: string,
  indexPath: string,
): {
  resolved?: SessionLineageRow | undefined;
  error?: string | undefined;
} {
  if (!isExactSessionId(sessionId)) {
    return {
      error:
        "session_ask requires an exact session UUID. Use autocomplete or session_search to find it.",
    };
  }

  try {
    return withSessionIndex(indexPath, { mode: "read", required: true }, ({ db }) => {
      const row = getSessionById(db, sessionId);
      if (!row) {
        return { error: `No indexed session found for id: ${sessionId}` };
      }

      return { resolved: row };
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function formatSessionAskHeader(sessionId: string, sessionName: string, question: string): string {
  return [
    `session: ${sessionId}`,
    `title: ${sessionName || "[unnamed]"}`,
    `question: ${question}`,
  ].join("\n");
}

function formatSessionAskAnswer(
  answer: string,
  relevantFiles: SessionAskRelevantFile[],
  debugSessionPath: string | undefined,
  routeAudit?: RouteAuditRecord | undefined,
): string {
  const lines = [answer || "No answer generated."];
  if (relevantFiles.length > 0) {
    lines.push("", "Relevant files:");
    lines.push(...relevantFiles.map((file) => `- ${file.path}: ${file.reason}`));
  }
  if (routeAudit) {
    lines.push("", `route: ${renderRouteAudit(routeAudit)}`);
  }
  if (debugSessionPath) {
    lines.push("", `debug_session: ${debugSessionPath}`);
  }
  return lines.join("\n");
}

function formatSessionAskAnswerPreview(answer: string, expanded: boolean, theme: Theme): string[] {
  const lines = answer.split(/\r?\n/);
  if (expanded || lines.length <= COLLAPSED_ANSWER_PREVIEW_ROWS) {
    return lines;
  }

  return [
    ...lines.slice(0, COLLAPSED_ANSWER_PREVIEW_ROWS),
    formatOverflowHint(lines.length - COLLAPSED_ANSWER_PREVIEW_ROWS, lines.length, theme),
  ];
}

function formatOverflowHint(remaining: number, total: number, theme: Theme): string {
  return `${theme.fg("muted", `... (${remaining} more lines, ${total} total,`)} ${theme.fg(
    "dim",
    formatKeyHint("app.tools.expand"),
  )}${theme.fg("muted", " to expand)")}`;
}

function formatKeyHint(keybinding: Keybinding): string {
  return getKeybindings().getKeys(keybinding).join("/");
}
