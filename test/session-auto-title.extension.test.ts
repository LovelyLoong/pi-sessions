import type { AgentRouterServiceJobRequestV2, AgentWorkerExecution } from "pi-agent-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAgentRouterV2ServiceFixture } from "./helpers/agent-router-v2.ts";

const { loadSettingsMock, resolveServiceMock } = vi.hoisted(() => ({
  loadSettingsMock: vi.fn(),
  resolveServiceMock: vi.fn(),
}));

vi.mock("../extensions/shared/agent-router-v2.ts", async () => {
  const actual = await vi.importActual<object>("../extensions/shared/agent-router-v2.ts");
  return {
    ...actual,
    createAgentRouterServiceV2Resolver: vi.fn(() => resolveServiceMock),
  };
});

vi.mock("../extensions/shared/settings.ts", () => ({
  loadSettings: loadSettingsMock,
  ModelReference: class ModelReference {
    constructor(
      readonly provider: string,
      readonly modelId: string,
    ) {}

    toString() {
      return `${this.provider}/${this.modelId}`;
    }
  },
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  loadSettingsMock.mockReturnValue({
    autoTitle: {
      refreshTurns: 4,
      timeoutMs: 15_000,
      model: {
        provider: "google",
        modelId: "gemini-flash-lite-latest",
      },
      prompt: "Default auto-title prompt",
    },
  });
});

function installService(
  handler: (request: AgentRouterServiceJobRequestV2) =>
    | Promise<{ output?: unknown; status?: "failed" | "cancelled" }>
    | {
        output?: unknown;
        status?: "failed" | "cancelled";
      },
) {
  const fixture = createAgentRouterV2ServiceFixture(handler);
  resolveServiceMock.mockResolvedValue(fixture.service);
  return fixture;
}

describe("session auto-title extension", () => {
  it("uses a V2 completion job even when no foreground or configured model resolves", async () => {
    const fixture = installService(async () => ({
      output: "Resolved Title",
      model: "fixture/router-selected",
    }));
    const { default: sessionAutoTitleExtension } = await import(
      "../extensions/session-auto-title.ts"
    );
    const { commands, handlers, pi } = createExtensionApi();
    sessionAutoTitleExtension(pi as never);

    const ctx = createRetitleContext({ availableModels: [], currentModel: undefined });
    await handlers.get("session_start")?.({}, ctx as never);
    await commands.get("title")?.("", ctx as never);

    expect(pi.setSessionName).toHaveBeenCalledWith("Resolved Title");
    expect(fixture.requests).toHaveLength(1);
    const submitted = fixture.requests[0];
    expect(submitted?.job.descriptor).toMatchObject({
      contractVersion: 2,
      jobClass: "completion",
      priority: "interactive",
      isolation: "process",
      retention: { mode: "ephemeral" },
      owner: { kind: "session", policy: { mode: "bound" } },
      capabilityNames: [],
    });
    expect(submitted?.job.execution.capabilities).toBeUndefined();
    expect(submitted?.job.execution.payload).toMatchObject({
      kind: "completion",
      maxTokens: 64,
    });
    expect(JSON.stringify(submitted?.job.descriptor)).not.toContain("gemini-flash-lite-latest");
    expect(JSON.stringify(submitted?.job.execution.payload)).not.toContain(
      "gemini-flash-lite-latest",
    );
  });

  it("preserves configured prompt and private context in the completion payload only", async () => {
    loadSettingsMock.mockReturnValue({
      autoTitle: {
        refreshTurns: 4,
        timeoutMs: 15_000,
        model: { provider: "google", modelId: "gemini-flash-lite-latest" },
        prompt: "Name sessions like terse incident reports.",
      },
    });
    let payload: AgentWorkerExecution | undefined;
    const fixture = installService(async (request) => {
      payload = request.job.execution.payload as AgentWorkerExecution;
      return { output: "Incident Report Title" };
    });
    const { default: sessionAutoTitleExtension } = await import(
      "../extensions/session-auto-title.ts"
    );
    const { commands, handlers, pi } = createExtensionApi();
    sessionAutoTitleExtension(pi as never);
    const ctx = createRetitleContext({
      availableModels: [{ provider: "google", id: "gemini-flash-lite-latest" }],
      currentModel: { provider: "openai", id: "gpt-5.4-mini" },
    });

    await handlers.get("session_start")?.({}, ctx as never);
    await commands.get("title")?.("", ctx as never);

    expect(payload).toMatchObject({
      kind: "completion",
      systemPrompt: "Name sessions like terse incident reports.",
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: expect.stringContaining("<session_context>") }],
        },
      ],
    });
    const prompt = (payload as Extract<AgentWorkerExecution, { kind: "completion" }>)
      .messages[0] as {
      content: Array<{ text: string }>;
    };
    expect(prompt.content[0]?.text).toContain(
      "<title_instructions>\nName sessions like terse incident reports.\n</title_instructions>",
    );
    expect(prompt.content[0]?.text).not.toContain("<current_title>");
    expect(JSON.stringify(fixture.requests[0]?.job.descriptor)).not.toContain(
      "Implement session auto-title",
    );
  });

  it("adds current-title preservation instructions only for periodic jobs", async () => {
    const fixture = installService(async () => ({ output: "Updated Title" }));
    const { generateAutoTitle } = await import("../extensions/session-auto-title/generate.ts");
    const ctx = createRetitleContext({
      availableModels: [],
      currentModel: { provider: "openai", id: "gpt-5.4-mini" },
    });
    const context = {
      cwd: "/repo/app",
      currentTitle: "Existing Title",
      conversationText: "user: keep working",
      userTurnCount: 5,
      assistantTurnCount: 4,
    };

    await generateAutoTitle(
      ctx as never,
      undefined,
      context,
      "manual",
      "Name this coding session.",
      15_000,
      { resolveService: async () => fixture.service, sessionId: "session-auto-title" },
    );
    await generateAutoTitle(
      ctx as never,
      undefined,
      context,
      "periodic",
      "Name this coding session.",
      15_000,
      { resolveService: async () => fixture.service, sessionId: "session-auto-title" },
    );

    const manual = fixture.requests[0]?.job.execution.payload as Extract<
      AgentWorkerExecution,
      { kind: "completion" }
    >;
    const periodic = fixture.requests[1]?.job.execution.payload as Extract<
      AgentWorkerExecution,
      { kind: "completion" }
    >;
    expect(manual.systemPrompt).toBe("Name this coding session.");
    expect(JSON.stringify(manual.messages)).not.toContain("<current_title>");
    expect(periodic.systemPrompt).toBe(
      "Name this coding session.\n\nPreserve the current title unless the conversation has meaningfully shifted.",
    );
    expect(JSON.stringify(periodic.messages)).toContain(
      "<current_title>Existing Title</current_title>",
    );
    expect(fixture.requests[0]?.job.descriptor.priority).toBe("interactive");
    expect(fixture.requests[1]?.job.descriptor.priority).toBe("background");
  });

  it("surfaces supervised manual failures through the existing command UI", async () => {
    installService(async () => {
      throw new Error("quota exceeded");
    });
    const { default: sessionAutoTitleExtension } = await import(
      "../extensions/session-auto-title.ts"
    );
    const { commands, handlers, pi } = createExtensionApi();
    sessionAutoTitleExtension(pi as never);
    const ctx = createRetitleContext({ availableModels: [], currentModel: undefined });

    await handlers.get("session_start")?.({}, ctx as never);
    await commands.get("title")?.("", ctx as never);

    expect(ctx.ui.notify).toHaveBeenCalledWith("Session retitle failed.", "error");
  });

  it("surfaces background supervised failures as the existing warning", async () => {
    installService(async () => {
      throw new Error("quota exceeded");
    });
    const { default: sessionAutoTitleExtension } = await import(
      "../extensions/session-auto-title.ts"
    );
    const { handlers, pi } = createExtensionApi();
    sessionAutoTitleExtension(pi as never);
    const ctx = createRetitleContext({
      availableModels: [],
      currentModel: undefined,
      hasUI: true,
    });

    await handlers.get("session_start")?.({}, ctx as never);
    await handlers.get("turn_end")?.({}, ctx as never);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(ctx.ui.notify).toHaveBeenCalledWith(
      "Auto-title failed: quota exceeded. Open /title for details.",
      "warning",
    );
  });

  it("rejects empty output and enforces the configured completion deadline", async () => {
    const { generateAutoTitle } = await import("../extensions/session-auto-title/generate.ts");
    const ctx = createRetitleContext({ availableModels: [], currentModel: undefined });
    const titleContext = {
      cwd: "/repo/app",
      currentTitle: undefined,
      conversationText: "user: private context",
      userTurnCount: 1,
      assistantTurnCount: 1,
    };
    const empty = createAgentRouterV2ServiceFixture(async () => ({ output: "   " }));
    await expect(
      generateAutoTitle(
        ctx as never,
        undefined,
        titleContext,
        "manual",
        "Name this session.",
        100,
        { resolveService: async () => empty.service, sessionId: "session-auto-title" },
      ),
    ).resolves.toMatchObject({
      ok: false,
      failure: { message: "Model returned an empty title." },
    });

    const stalled = createAgentRouterV2ServiceFixture(async (request) => {
      const signal = request.job.signal;
      if (!signal?.aborted) {
        await new Promise<void>((resolve) =>
          signal?.addEventListener("abort", () => resolve(), { once: true }),
        );
      }
      return { status: "cancelled" };
    });
    await expect(
      generateAutoTitle(ctx as never, undefined, titleContext, "manual", "Name this session.", 5, {
        resolveService: async () => stalled.service,
        sessionId: "session-auto-title",
      }),
    ).resolves.toMatchObject({
      ok: false,
      failure: { message: "Request was aborted." },
    });
  });

  it("runs bulk retitle through completion jobs without requiring a resolved model", async () => {
    const fixture = createAgentRouterV2ServiceFixture(async () => ({ output: "Bulk Title" }));
    const { createSessionAutoTitleController } = await import(
      "../extensions/session-auto-title/controller.ts"
    );
    const { runBulkRetitle } = await import("../extensions/session-auto-title/retitle.ts");
    const { pi } = createExtensionApi();
    const ctx = createRetitleContext({ availableModels: [], currentModel: undefined });
    const controller = createSessionAutoTitleController({
      refreshTurns: 4,
      timeoutMs: 15_000,
      model: undefined,
      prompt: "Default auto-title prompt",
    });
    controller.handleSessionStart(ctx as never);

    const result = await runBulkRetitle(
      pi as never,
      controller,
      ctx as never,
      undefined,
      {
        scope: "folder",
        sessions: [{ path: "/tmp/session.jsonl", name: undefined }] as never,
        totalCount: 1,
        untitledCount: 1,
      },
      "backfill",
      () => 1,
      "Name this session.",
      15_000,
      {
        resolveService: async () => fixture.service,
        signal: new AbortController().signal,
        priority: "background",
      },
    );

    expect(result).toEqual({ attempted: 1, retitled: 1, unchanged: 0, failed: 0 });
    expect(fixture.requests[0]?.job.descriptor).toMatchObject({
      jobClass: "completion",
      priority: "background",
    });
  });

  it("cancels in-flight title jobs on session shutdown", async () => {
    let supervisedSignal: AbortSignal | undefined;
    installService(async (request) => {
      supervisedSignal = request.job.signal;
      if (!supervisedSignal?.aborted) {
        await new Promise<void>((resolve) =>
          supervisedSignal?.addEventListener("abort", () => resolve(), { once: true }),
        );
      }
      return { status: "cancelled" };
    });
    const { default: sessionAutoTitleExtension } = await import(
      "../extensions/session-auto-title.ts"
    );
    const { handlers, pi } = createExtensionApi();
    sessionAutoTitleExtension(pi as never);
    const ctx = createRetitleContext({ availableModels: [], currentModel: undefined });

    await handlers.get("session_start")?.({}, ctx as never);
    await handlers.get("turn_end")?.({}, ctx as never);
    await Promise.resolve();
    await handlers.get("session_shutdown")?.({}, ctx as never);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(supervisedSignal?.aborted).toBe(true);
  });
});

function createExtensionApi() {
  const commands = new Map<string, (args: string, ctx: unknown) => Promise<void>>();
  const handlers = new Map<string, (event: unknown, ctx: unknown) => Promise<void>>();
  const pi = {
    appendEntry: vi.fn(),
    events: { emit: vi.fn(), on: vi.fn(() => () => {}) },
    on(event: string, handler: (event: unknown, ctx: unknown) => Promise<void>) {
      handlers.set(event, handler);
    },
    registerCommand(
      name: string,
      spec: { handler: (args: string, ctx: unknown) => Promise<void> },
    ) {
      commands.set(name, spec.handler);
    },
    setSessionName: vi.fn(),
  };
  return { commands, handlers, pi };
}

function createRetitleContext(options: {
  availableModels: Array<{ provider: string; id: string }>;
  currentModel: { provider: string; id: string } | undefined;
  hasUI?: boolean;
}) {
  const entries = [
    {
      type: "message",
      id: "user-1",
      parentId: null,
      timestamp: "2026-03-23T00:00:01.000Z",
      message: {
        role: "user",
        content: [{ type: "text", text: "Implement session auto-title" }],
        timestamp: 1,
      },
    },
    {
      type: "message",
      id: "assistant-1",
      parentId: "user-1",
      timestamp: "2026-03-23T00:00:02.000Z",
      message: {
        role: "assistant",
        content: [{ type: "text", text: "Done" }],
        timestamp: 2,
      },
    },
  ];
  return {
    cwd: "/repo/app",
    hasUI: options.hasUI ?? false,
    model: options.currentModel,
    modelRegistry: {
      getAvailable() {
        return options.availableModels;
      },
    },
    sessionManager: {
      getBranch: () => entries,
      getEntries: () => entries,
      getLeafId: () => "assistant-1",
      getSessionFile: () => "/tmp/session.jsonl",
      getSessionId: () => "session-auto-title",
      getSessionName: () => undefined,
    },
    ui: { notify: vi.fn() },
    waitForIdle: vi.fn(async () => {}),
  };
}
