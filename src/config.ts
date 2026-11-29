import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { ProjectConfig } from "./types.js";

const commandSchema = z.array(z.string().min(1)).min(1);
const windowsAbsolutePath = z.string().refine(path.win32.isAbsolute, {
  message: "must be an absolute Windows path",
});

const projectSchema = z.object({
  alias: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  localPath: windowsAbsolutePath,
  defaultBranch: z.string().min(1),
  commands: z.object({
    install: commandSchema,
    start: commandSchema,
    healthCheck: commandSchema,
    test: commandSchema,
  }),
  baseUrl: z.string().url().refine((value) => {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  }, "baseUrl must use http or https"),
  allowedRoutes: z.array(z.string().startsWith("/")).min(1),
  browserProfilePath: windowsAbsolutePath,
  optionalEnvironmentVariables: z.array(
    z.string().regex(/^[A-Z_][A-Z0-9_]*$/),
  ),
}).strict();

const registrySchema = z.object({ projects: z.array(projectSchema).min(1) })
  .superRefine(({ projects }, context) => {
    const aliases = new Set<string>();
    for (const project of projects) {
      if (aliases.has(project.alias)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `duplicate project alias: ${project.alias}`,
        });
      }
      aliases.add(project.alias);
    }
  });

export class ProjectRegistry {
  readonly #projects: ReadonlyMap<string, ProjectConfig>;

  private constructor(projects: readonly ProjectConfig[]) {
    this.#projects = new Map(projects.map((project) => [project.alias, project]));
  }

  static parse(input: unknown): ProjectRegistry {
    const parsed = registrySchema.parse(input);
    return new ProjectRegistry(parsed.projects);
  }

  static async load(filePath: string): Promise<ProjectRegistry> {
    const content = await readFile(filePath, "utf8");
    return ProjectRegistry.parse(JSON.parse(content) as unknown);
  }

  get(alias: string): ProjectConfig {
    const project = this.#projects.get(alias);
    if (!project) throw new Error(`Unregistered project: ${alias}`);
    return project;
  }

  list(): readonly ProjectConfig[] {
    return [...this.#projects.values()];
  }
}
