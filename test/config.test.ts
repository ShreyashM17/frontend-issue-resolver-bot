import path from "node:path";
import { describe, expect, it } from "vitest";
import { ProjectRegistry } from "../src/config.js";

const validProject = {
  alias: "frontend",
  localPath: "C:\\work\\frontend",
  defaultBranch: "main",
  commands: {
    install: ["npm", "ci"],
    start: ["npm", "run", "dev"],
    healthCheck: ["npm", "run", "healthcheck"],
    test: ["npm", "test"],
  },
  baseUrl: "http://127.0.0.1:3000",
  allowedRoutes: ["/", "/settings"],
  browserProfilePath: "C:\\profiles\\frontend",
  optionalEnvironmentVariables: ["API_URL"],
};

describe("ProjectRegistry", () => {
  it("loads the checked-in sample registry", async () => {
    const registry = await ProjectRegistry.load(path.resolve("config/projects.json"));
    expect(registry.get("sample-frontend").defaultBranch).toBe("main");
  });

  it("rejects invalid configuration", () => {
    expect(() => ProjectRegistry.parse({
      projects: [{ ...validProject, localPath: "relative/path" }],
    })).toThrow(/absolute Windows path/);
  });

  it("rejects duplicate aliases", () => {
    expect(() => ProjectRegistry.parse({
      projects: [validProject, validProject],
    })).toThrow(/duplicate project alias/);
  });

  it("rejects unregistered repositories", () => {
    const registry = ProjectRegistry.parse({ projects: [validProject] });
    expect(() => registry.get("unknown")).toThrow("Unregistered project: unknown");
  });
});
