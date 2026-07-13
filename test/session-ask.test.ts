import { writeFileSync } from "node:fs";
import path from "node:path";
import type { ExtensionAPI, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it, vi } from "vitest";
import sessionAskExtension, {
  createLegacySessionAskExtension,
  createSessionAskExtension,
} from "../extensions/session-ask.ts";
import {
  initializeSchema,
  insertSession,
  openIndexDatabase,
  setMetadata,
} from "../extensions/shared/session-index/index.ts";
import { createTestFilesystem } from "./test-helpers.ts";

const { createRoutedSessionAskRunnerMock, routedRunnerMock, runSessionAskAgentMock } = vi.hoisted(
  () => {
    const routedRunnerMock = vi.fn();
    return {
      createRoutedSessionAskRunnerMock: vi.fn(() => routedRunnerMock),
      routedRunnerMock,
      runSessionAskAgentMock: vi.fn(),
    };
  },
);

vi.mock("../extensions/session-ask/agent.ts", () => ({
  runSessionAskAgent: runSessionAskAgentMock,
}));

vi.mock("../extensions/session-ask/routed-agent.ts", () => ({
  createRoutedSessionAskRunner: createRoutedSessionAskRunnerMock,
}));

const legacySessionAskExtension = createLegacySessionAskExtension();
const testFs = createTestFilesystem("pi-sessions-ask-");
const originalAgentDir = process.env.PI_CODING_AGENT_DIR;

afterEach(() => {
  runSessionAskAgentMock.mockReset();
  routedRunnerMock.mockReset();
  createRoutedSessionAskRunnerMock.mockClear();
  if (originalAgentDir === undefined) {
    delete process.env.PI_CODING_AGENT_DIR;
  } else {
    process.env.PI_CODING_AGENT_DIR = originalAgentDir;
  }
  testFs.cleanup();
});

it("uses routed execution by default while retaining injected and explicit legacy rollback seams", () => {
  const injectedRunner = vi.fn();
  const events = { emit: vi.fn(), on: vi.fn() };
  const injectedTool = registerSessionAskTool(
    createSessionAskExtension({ runner: injectedRunner }),
  );
  const defaultTool = registerSessionAskTool(sessionAskExtension, events);
  const legacyTool = registerSessionAskTool(legacySessionAskExtension);

  expect(injectedTool.name).toBe("session_ask");
  expect(defaultTool.name).toBe("session_ask");
  expect(legacyTool.name).toBe("session_ask");
  expect(createRoutedSessionAskRunnerMock).toHaveBeenCalledWith({ events });
  expect(injectedRunner).not.toHaveBeenCalled();
  expect(routedRunnerMock).not.toHaveBeenCalled();
  expect(runSessionAskAgentMock).not.toHaveBeenCalled();
});

it("requires a non-empty question", async () => {
  const tool = registerSessionAskTool();

  await expect(
    tool.execute(
      "tool-1",
      { session: "12345678-1234-1234-1234-123456789abc", question: "   " },
      undefined,
      undefined,
      createToolContext(testFs.createTempDir()),
    ),
  ).rejects.toThrow("session_ask requires a question.");
});

it("rejects non-uuid session references", async () => {
  const tool = registerSessionAskTool();

  await expect(
    tool.execute(
      "tool-1",
      { session: "@handoff/12345678", question: "What happened?" },
      undefined,
      undefined,
      createToolContext(testFs.createTempDir()),
    ),
  ).rejects.toThrow("requires an exact session UUID");
});

it("returns a friendly error for a missing indexed session id", async () => {
  const agentDir = testFs.createTempDir();
  const root = testFs.createTempDir();
  const indexDir = testFs.ensureDir(path.join(root, "index"));
  const dbPath = path.join(indexDir, "index.sqlite");
  process.env.PI_CODING_AGENT_DIR = agentDir;
  configureIndexSettings(agentDir, indexDir);

  const db = openIndexDatabase(dbPath, { create: true });
  initializeSchema(db);
  setMetadata(db, "indexed_at", "2026-03-22T00:00:00.000Z");
  db.close();

  const tool = registerSessionAskTool();
  await expect(
    tool.execute(
      "tool-1",
      { session: "12345678-1234-1234-1234-123456789abc", question: "What happened?" },
      undefined,
      undefined,
      createToolContext(root),
    ),
  ).rejects.toThrow("No indexed session found");
});

it("resolves an exact session id through the index", async () => {
  const agentDir = testFs.createTempDir();
  const root = testFs.createTempDir();
  const indexDir = testFs.ensureDir(path.join(root, "index"));
  const dbPath = path.join(indexDir, "index.sqlite");
  process.env.PI_CODING_AGENT_DIR = agentDir;
  configureIndexSettings(agentDir, indexDir);

  const sessionId = "12345678-1234-1234-1234-123456789abc";
  const sessionPath = testFs.writeJsonlFile(root, "session.jsonl", [
    {
      type: "session",
      id: sessionId,
      timestamp: "2026-03-22T00:00:00.000Z",
      cwd: "/repo/app",
    },
    {
      type: "message",
      id: "user-1",
      parentId: null,
      timestamp: "2026-03-22T00:00:01.000Z",
      message: {
        role: "user",
        content: [{ type: "text", text: "Raw id session" }],
      },
    },
  ]);

  const db = openIndexDatabase(dbPath, { create: true });
  initializeSchema(db);
  setMetadata(db, "indexed_at", "2026-03-22T00:00:00.000Z");
  insertSession(
    db,
    {
      sessionId,
      sessionPath,
      sessionName: "",
      cwd: "/repo/app",
      repoRoots: ["/repo"],
      startedAt: "2026-03-22T00:00:00.000Z",
      modifiedAt: "2026-03-22T00:00:01.000Z",
      messageCount: 1,
      entryCount: 1,
    },
    "full_reindex",
  );
  db.close();

  runSessionAskAgentMock.mockResolvedValue({
    answer: "Resolved by exact id.",
    relevantFiles: [],
  });

  const tool = registerSessionAskTool();
  const result = await tool.execute(
    "tool-1",
    { session: sessionId, question: "What happened?" },
    undefined,
    undefined,
    createToolContext(root),
  );

  expect(result.details).toMatchObject({
    sessionId,
    sessionPath,
  });
  expect((result.content[0] as { text: string }).text).toContain("Resolved by exact id.");
});

it("includes session metadata and question in updates and final output", async () => {
  const agentDir = testFs.createTempDir();
  const root = testFs.createTempDir();
  const indexDir = testFs.ensureDir(path.join(root, "index"));
  const dbPath = path.join(indexDir, "index.sqlite");
  process.env.PI_CODING_AGENT_DIR = agentDir;
  configureIndexSettings(agentDir, indexDir);

  const sessionId = "aaaaaaaa-1234-1234-1234-123456789abc";
  const sessionPath = testFs.writeJsonlFile(testFs.createTempDir(), "session.jsonl", [
    {
      type: "session",
      id: sessionId,
      timestamp: "2026-03-22T00:00:00.000Z",
      cwd: "/repo/app",
    },
    {
      type: "session_info",
      id: "info-1",
      parentId: null,
      timestamp: "2026-03-22T00:00:01.000Z",
      name: "Ask title",
    },
    {
      type: "message",
      id: "user-1",
      parentId: "info-1",
      timestamp: "2026-03-22T00:00:02.000Z",
      message: {
        role: "user",
        content: [{ type: "text", text: "What decisions were made?" }],
      },
    },
  ]);

  const db = openIndexDatabase(dbPath, { create: true });
  initializeSchema(db);
  setMetadata(db, "indexed_at", "2026-03-22T00:00:00.000Z");
  insertSession(
    db,
    {
      sessionId,
      sessionPath,
      sessionName: "Ask title",
      cwd: "/repo/app",
      repoRoots: ["/repo"],
      startedAt: "2026-03-22T00:00:00.000Z",
      modifiedAt: "2026-03-22T00:00:02.000Z",
      messageCount: 1,
      entryCount: 2,
    },
    "full_reindex",
  );
  db.close();

  runSessionAskAgentMock.mockResolvedValue({
    answer: "Decisions were made carefully.",
    relevantFiles: [],
    routeAudit: {
      version: 1,
      routeId: "route-test",
      taskId: "session-ask:test",
      taskKind: "session-analysis",
      success: true,
      decisionSource: "router",
      selectedTarget: {
        executorId: "pi",
        model: "openai-codex/gpt-5.4-mini",
        thinkingLevel: "medium",
      },
      selectedHealth: { status: "healthy", latencyMs: 120 },
      elapsedMs: 950,
      fallbackCount: 1,
      ranked: [],
      attempts: [
        {
          executorId: "pi",
          model: "openai-codex/gpt-5.6-luna",
          thinkingLevel: "low",
          elapsedMs: 400,
          failureClass: "timeout",
        },
        {
          executorId: "pi",
          model: "openai-codex/gpt-5.4-mini",
          thinkingLevel: "medium",
          elapsedMs: 550,
        },
      ],
    },
  });

  const tool = registerSessionAskTool();
  const updates: Array<{ content: Array<{ type: string; text?: string }> }> = [];
  const result = await tool.execute(
    "tool-1",
    { session: sessionId, question: "Summarize the decisions." },
    undefined,
    (update) => updates.push(update),
    createToolContext(root),
  );

  expect(updates).toHaveLength(2);
  expect((updates[1]?.content[0] as { text: string }).text).toContain(`session: ${sessionId}`);
  expect((updates[1]?.content[0] as { text: string }).text).toContain("title: Ask title");
  expect((updates[1]?.content[0] as { text: string }).text).toContain(
    "question: Summarize the decisions.",
  );

  const text = (result.content[0] as { text: string }).text;
  expect(text).toContain(`session: ${sessionId}`);
  expect(text).toContain("title: Ask title");
  expect(text).toContain("question: Summarize the decisions.");
  expect(text).toContain("Decisions were made carefully.");
  expect(text).toContain("route: ✓ route session-analysis");
  expect(text).toContain("openai-codex/gpt-5.4-mini@medium");
  expect(text).toContain("1 fallback");
  expect(result.details).toMatchObject({
    routeAudit: {
      routeId: "route-test",
      fallbackCount: 1,
    },
  });
  const rendered = tool.renderResult?.(
    result,
    { expanded: true, isPartial: false },
    {
      fg: (_color: string, value: string) => value,
      bold: (value: string) => value,
    } as never,
    { isError: false } as never,
  );
  const expandedText = rendered?.render(160).join("\n") ?? "";
  expect(expandedText).toContain("Candidates:");
  expect(expandedText).toContain("Attempts:");
  expect(expandedText).toContain("gpt-5.6-luna@low — timeout");
});

function registerSessionAskTool(
  extension: (pi: ExtensionAPI) => void = legacySessionAskExtension,
  events = { emit: vi.fn(), on: vi.fn() },
) {
  let registeredTool: ToolDefinition | undefined;

  extension({
    registerTool(tool: ToolDefinition) {
      registeredTool = tool;
    },
    getThinkingLevel() {
      return "off";
    },
    events,
  } as unknown as ExtensionAPI);

  if (!registeredTool) {
    throw new Error("session_ask tool was not registered");
  }

  return registeredTool;
}

function configureIndexSettings(agentDir: string, dir: string): void {
  writeFileSync(
    path.join(agentDir, "settings.json"),
    `${JSON.stringify({ sessions: { index: { dir } } }, null, 2)}\n`,
  );
}

function createToolContext(cwd: string) {
  return {
    cwd,
    model: { provider: "openai", id: "gpt-5.4" },
    modelRegistry: {
      async getApiKeyAndHeaders() {
        return { ok: true, apiKey: "test-key", headers: undefined };
      },
    },
  } as never;
}
