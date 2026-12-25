/**
 * The student kit, swimstore: the assignment it names exists and adds up to
 * 100 marks, the kit ships the files the lessons point at and nothing that
 * gives the assignment away, and the download holds exactly the kit's own
 * files. The kit's own type-check, tests and build run in CI as a separate
 * job (and locally with `npm run check:kit`), because they need the kit's
 * dependencies installed.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { unzipSync } from "fflate";
import {
  KIT_GENERATED_DIRS,
  KIT_GENERATED_FILES,
  SITE_DIR,
  STARTER_KIT_DIR,
  STARTER_KIT_FOLDER_IN_ZIP,
  STARTER_KIT_ZIP,
  kitFiles,
  posixRelative,
} from "../scripts/site-files.ts";

const ASSIGNMENTS = ["a1-pool-length"] as const;
const files = kitFiles().map((file) => ({ file, name: posixRelative(STARTER_KIT_DIR, file) }));
const read = (name: string): string => readFileSync(join(STARTER_KIT_DIR, name), "utf8");

describe("the student kit", () => {
  it("has the assignment, with instructions and a rubric worth 100 points", () => {
    for (const folder of ASSIGNMENTS) {
      const base = join(STARTER_KIT_DIR, "assignments", folder);
      assert.ok(existsSync(join(base, "README.md")), `${folder}/README.md is missing`);
      const rubric = readFileSync(join(base, "RUBRIC.md"), "utf8");
      const points = [...rubric.matchAll(/^\| \*\*(.+?)\*\* \| (\d+) \|/gmu)].map((match) => Number(match[2]));
      assert.ok(points.length >= 5, `${folder}/RUBRIC.md: could not read the criteria`);
      assert.equal(points.reduce((sum, value) => sum + value, 0), 100, `${folder}/RUBRIC.md should total 100`);
    }
  });

  it("ships the files that the lessons and demonstrations point at", () => {
    for (const name of [
      ".env.example",
      ".gitignore",
      "README.md",
      "package.json",
      "package-lock.json",
      "vercel.json",
      "next.config.ts",
      "migrations/0001_swimmers_and_swims.sql",
      "migrations/0002_request_id.sql",
      "lib/db.ts",
      "lib/connect.ts",
      "lib/migrate.ts",
      "lib/store.ts",
      "lib/tools.ts",
      "lib/chat.ts",
      "lib/scripted-model.ts",
      "scripts/migrate.ts",
      "scripts/seed.ts",
      "scripts/ping.ts",
      "scripts/sql.ts",
      "scripts/swim.ts",
      "scripts/chat.ts",
      "app/api/health/route.ts",
      "app/api/chat/route.ts",
    ]) {
      assert.ok(existsSync(join(STARTER_KIT_DIR, name)), `${name} is missing`);
    }
  });

  it("ships nothing from the instructor's folder, no solutions and no secrets", () => {
    for (const { name } of files) {
      assert.doesNotMatch(name, /(^|\/)(solutions?|instructor|transcripts)(\/|$)/iu, `${name} does not belong in the kit`);
      assert.doesNotMatch(name, KIT_GENERATED_FILES, `${name} is generated or private`);
      for (const part of name.split("/")) {
        assert.ok(!KIT_GENERATED_DIRS.has(part), `${name} is inside a generated folder`);
      }
    }
    for (const { file, name } of files) {
      const text = readFileSync(file, "utf8");
      assert.doesNotMatch(text, /npg_[A-Za-z0-9]{6,}|sk-ant-[A-Za-z0-9_-]{8,}/u, `${name} holds what looks like a credential`);
      assert.doesNotMatch(text, /ep-square-fog|hidden-queen/u, `${name} names the recording's temporary database`);
    }
  });

  it("leaves the assignment unsolved", () => {
    assert.ok(!files.some(({ name }) => /^migrations\/0003/u.test(name)), "migration 0003 is the student's to write");
    for (const name of ["lib/store.ts", "lib/tools.ts", "migrations/0001_swimmers_and_swims.sql"]) {
      assert.doesNotMatch(read(name), /pool_length|poolLength/u, `${name} already knows about pool length`);
    }
    assert.match(read("lib/tools.ts"), /\['yards', 'meters'\] as const/u, "the tools accept yards and meters only");
  });

  it("starts with no account: a local database and the scripted stand-in", () => {
    const example = read(".env.example");
    assert.match(example, /^DATABASE_URL=pglite:/mu, ".env.example should point at the local database");
    assert.match(example, /^SWIMBOT_MODEL=scripted$/mu, ".env.example should choose the scripted stand-in");
    assert.doesNotMatch(example, /^ANTHROPIC_API_KEY=\S/mu, ".env.example must not carry a key");
  });

  it("pins a patched Next.js and migrates before it builds on Vercel", () => {
    const manifest = JSON.parse(read("package.json")) as { dependencies: Record<string, string>; scripts: Record<string, string> };
    const next = manifest.dependencies["next"] ?? "";
    const version = /^(\d+)\.(\d+)\.(\d+)$/u.exec(next);
    assert.ok(version, `next should be pinned to an exact version, found "${next}"`);
    const [major, minor, patch] = version.slice(1).map(Number) as [number, number, number];
    assert.ok(
      major > 16 || (major === 16 && (minor > 4 || (minor === 4 && patch >= 5))),
      `next ${next} is in the range the advisories cover (16.0.0 to 16.4.4)`,
    );
    for (const script of ["check", "db:migrate", "db:seed", "db:ping", "sql", "swim", "chat"]) {
      assert.ok(manifest.scripts[script], `package.json has no "${script}" script`);
    }
    const vercel = JSON.parse(read("vercel.json")) as { buildCommand?: string };
    assert.equal(vercel.buildCommand, "npm run db:migrate && npm run build");
  });

  it("is zipped with its hidden files and without anything generated", { skip: existsSync(join(SITE_DIR, STARTER_KIT_ZIP)) ? false : "run npm run build first" }, () => {
    const entries = Object.keys(unzipSync(new Uint8Array(readFileSync(join(SITE_DIR, STARTER_KIT_ZIP)))));
    for (const name of [".env.example", ".gitignore", "package-lock.json", "migrations/0001_swimmers_and_swims.sql", "assignments/a1-pool-length/RUBRIC.md"]) {
      assert.ok(entries.includes(`${STARTER_KIT_FOLDER_IN_ZIP}/${name}`), `the zip is missing ${name}`);
    }
    for (const entry of entries) {
      assert.doesNotMatch(entry, /(^|\/)(node_modules|\.next|\.data|\.vercel)\//u, `the zip should not contain ${entry}`);
      assert.doesNotMatch(entry, /\.env\.local$|\.tsbuildinfo$/u, `the zip should not contain ${entry}`);
    }
    assert.equal(entries.length, files.length, "the zip and the kit folder should hold the same files");
  });
});
