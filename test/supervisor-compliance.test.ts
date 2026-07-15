import { readdir, readFile } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { scanComplianceSource } from "pi-agent-router";
import { describe, expect, it } from "vitest";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const extensionsRoot = join(projectRoot, "extensions");

async function sourceFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) files.push(...(await sourceFiles(path)));
    else if (extname(entry.name) === ".ts") files.push(path);
  }
  return files.sort((left, right) => left.localeCompare(right));
}

describe("global Supervisor compliance", () => {
  it("finds no direct Pi Agent or completion dispatch in any extension source", async () => {
    const findings = [];
    for (const file of await sourceFiles(extensionsRoot)) {
      const source = await readFile(file, "utf8");
      findings.push(...scanComplianceSource(source, relative(projectRoot, file)).findings);
    }

    expect(findings).toEqual([]);
  });

  it("keeps all three Pi-model workloads on the shared Service V2 boundary", async () => {
    const ask = await readFile(join(extensionsRoot, "session-ask", "routed-agent.ts"), "utf8");
    const handoff = await readFile(join(extensionsRoot, "session-handoff", "extract.ts"), "utf8");
    const title = await readFile(join(extensionsRoot, "session-auto-title", "generate.ts"), "utf8");

    expect(ask).toContain('jobClass: "full-agent"');
    expect(handoff).toContain('jobClass: "full-agent"');
    expect(title).toContain('jobClass: "completion"');
    for (const source of [ask, handoff, title]) {
      expect(source).toContain("runSupervisedJob");
      expect(source).not.toContain("createAgentSession");
      expect(source).not.toContain("completeSimple");
      expect(source).not.toContain("AgentRouterRuntime");
    }
  });
});
