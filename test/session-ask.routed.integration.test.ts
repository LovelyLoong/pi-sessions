import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const askSources = [
  new URL("../extensions/session-ask.ts", import.meta.url),
  new URL("../extensions/session-ask/agent.ts", import.meta.url),
  new URL("../extensions/session-ask/routed-agent.ts", import.meta.url),
];

describe("session_ask Service V2 source boundary", () => {
  it("contains no executable direct-Agent, Service V1, or local Router runtime fallback", async () => {
    const sources = await Promise.all(
      askSources.map((url) => readFile(fileURLToPath(url), "utf8")),
    );
    const combined = sources.join("\n");

    expect(combined).not.toContain("createAgentSession");
    expect(combined).not.toContain("AgentRouterRuntime");
    expect(combined).not.toContain("requireConfiguredAgentRouterService(");
    expect(combined).not.toContain("runSessionAskAgent");
    expect(combined).not.toContain("createLegacySessionAskExtension");
    expect(combined).toContain('jobClass: "full-agent"');
    expect(combined).toContain("createAgentRouterServiceV2Resolver");
    expect(combined).toContain("runSupervisedJob");
  });
});
