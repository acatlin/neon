/**
 * Shared knowledge about which files make up the public site, used by the
 * build, the content checks and the link checkers.
 */
import { readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SITE_DIR = join(ROOT, "_site");

/** Folders that are published as they are. */
export const PUBLIC_DIRS = ["lessons", "demos", "reference", "assets"] as const;

/** Folder whose contents are zipped into a download for students. */
export const STARTER_KIT_DIR = join(ROOT, "starter-kit");
export const STARTER_KIT_ZIP = "downloads/swimstore-kit.zip";
export const STARTER_KIT_FOLDER_IN_ZIP = "swimstore-kit";

/**
 * What installing and running the kit leaves behind. None of it is published:
 * a local build and a clean checkout must make the same archive, and a
 * student's zip must never carry someone's .env.local.
 */
export const KIT_GENERATED_DIRS = new Set(["node_modules", ".next", ".data", ".vercel"]);
export const KIT_GENERATED_FILES = /(^|\/)(\.env(\..+)?\.local|\.env|\.env\.local|next-env\.d\.ts|\.neon|[^/]+\.tsbuildinfo|[^/]+\.log|[^/]+\.lock)$/u;

/** The kit's own files, as absolute paths, without descending into generated folders. */
export function kitFiles(): string[] {
  const prune = (dir: string): string[] =>
    readdirSync(dir)
      .sort()
      .flatMap((name) => {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) {
          return KIT_GENERATED_DIRS.has(name) ? [] : prune(full);
        }
        return KIT_GENERATED_FILES.test(posixRelative(STARTER_KIT_DIR, full)) ? [] : [full];
      });
  return prune(STARTER_KIT_DIR);
}

/** Every file under `dir`, as absolute paths, in a stable order. */
export function walk(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      found.push(...walk(full));
    } else {
      found.push(full);
    }
  }
  return found;
}

/** A path relative to `from`, always with forward slashes. */
export function posixRelative(from: string, to: string): string {
  return relative(from, to).split(sep).join("/");
}

/** Root-level HTML pages of the site (index.html, resources.html, ...). */
export function rootPages(): string[] {
  return readdirSync(ROOT)
    .filter((name) => name.endsWith(".html"))
    .sort()
    .map((name) => join(ROOT, name));
}

/** Every HTML page in the source tree that is published. */
export function sourcePages(): string[] {
  const pages = rootPages();
  for (const dir of ["lessons", "demos", "reference"]) {
    const full = join(ROOT, dir);
    try {
      pages.push(...walk(full).filter((file) => file.endsWith(".html")));
    } catch {
      // The folder may not exist yet in a fresh workspace.
    }
  }
  return pages;
}
