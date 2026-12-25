/**
 * Rules that every published page must meet. These run in CI, so a lesson
 * that forgets its primary source, a quiz whose answer options give the game
 * away by their length, a rubric that drifts from the kit, or a transcript
 * that still shows a real account name, cannot be merged.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { lintQuiz, parseQuiz, type QuizData } from "../src/quiz-core.ts";
import { ROOT, posixRelative, sourcePages } from "../scripts/site-files.ts";

const pages = sourcePages().map((file) => {
  const html = readFileSync(file, "utf8");
  return { file, name: posixRelative(ROOT, file), html, document: new JSDOM(html).window.document };
});

/** The assignment asks for a pool length per swimmer. No lesson or demonstration may show how. */
const ASSIGNMENT_ANSWER = /pool_length|poolLength|0003_/u;

const lessons = pages.filter((page) => page.name.startsWith("lessons/"));
const demos = pages.filter((page) => page.name.startsWith("demos/"));

function quizzesOf(document: Document): QuizData[] {
  return [...document.querySelectorAll('section.quiz script[type="application/json"]')].map((script) =>
    parseQuiz(JSON.parse(script.textContent ?? "")),
  );
}

describe("every page", () => {
  it("there are pages to check", () => {
    assert.ok(pages.length > 0, "no HTML pages found");
  });

  for (const page of pages) {
    describe(page.name, () => {
      it("has the basics: language, title, viewport, one h1, a main landmark, a skip link", () => {
        const { document } = page;
        assert.equal(document.documentElement.getAttribute("lang"), "en");
        assert.ok((document.title ?? "").trim().length > 0, "missing <title>");
        assert.ok(document.querySelector('meta[name="viewport"]'), "missing viewport meta");
        assert.ok(document.querySelector('meta[name="description"]'), "missing meta description");
        assert.equal(document.querySelectorAll("h1").length, 1, "expected exactly one <h1>");
        assert.ok(document.querySelector("main#main"), 'missing <main id="main">');
        assert.ok(document.querySelector('a.skip-link[href="#main"]'), "missing skip link");
      });

      it("uses the shared stylesheet and script", () => {
        const { document } = page;
        const prefix = page.name.includes("/") ? "../" : "";
        assert.ok(
          document.querySelector(`link[rel="stylesheet"][href="${prefix}assets/css/course.css"]`),
          "must link the shared stylesheet",
        );
        assert.ok(document.querySelector(`script[src="${prefix}assets/js/course.js"]`), "must load the shared script");
        assert.equal(document.querySelectorAll("style").length, 0, "no inline <style>: put rules in course.css");
      });

      it("opens external links safely and gives images alt text", () => {
        const { document } = page;
        for (const link of document.querySelectorAll('a[target="_blank"]')) {
          assert.match(link.getAttribute("rel") ?? "", /noopener/u, `add rel="noopener" to ${link.getAttribute("href")}`);
        }
        for (const image of document.querySelectorAll("img")) {
          assert.ok(image.hasAttribute("alt"), `image ${image.getAttribute("src")} needs alt text`);
        }
        for (const svg of document.querySelectorAll("figure svg")) {
          assert.ok(
            svg.getAttribute("role") === "img" && (svg.hasAttribute("aria-labelledby") || svg.hasAttribute("aria-label")),
            'figure SVGs need role="img" and an accessible name',
          );
        }
      });

      it("has fair, well-formed quizzes", () => {
        for (const quiz of quizzesOf(page.document)) {
          const errors = lintQuiz(quiz).filter((issue) => issue.severity === "error");
          assert.deepEqual(errors, [], `quiz ${quiz.id}`);
          const warnings = lintQuiz(quiz).filter((issue) => issue.severity === "warning");
          assert.deepEqual(warnings, [], `quiz ${quiz.id}`);
        }
      });
    });
  }

  it("uses each quiz id and question id only once across the site", () => {
    const quizIds = new Map<string, string>();
    const questionIds = new Map<string, string>();
    for (const page of pages) {
      for (const quiz of quizzesOf(page.document)) {
        assert.equal(quizIds.get(quiz.id), undefined, `quiz id "${quiz.id}" is used twice`);
        quizIds.set(quiz.id, page.name);
        for (const question of quiz.questions) {
          assert.equal(questionIds.get(question.id), undefined, `question id "${question.id}" is used twice`);
          questionIds.set(question.id, page.name);
        }
      }
    }
  });
});

describe("every lesson", () => {
  it("there are six lessons, numbered in order", () => {
    assert.equal(lessons.length, 6, `found ${lessons.length} lessons`);
    lessons.forEach((lesson, index) => {
      const expected = String(index + 1).padStart(4, "0");
      assert.ok(basename(lesson.file).startsWith(`${expected}-`), `${lesson.name} should start with ${expected}-`);
    });
  });

  for (const lesson of lessons) {
    describe(lesson.name, () => {
      const { document } = lesson;

      it("states the win, recommends a primary source, and points to the tutor", () => {
        assert.ok(document.querySelector(".callout.win"), "missing the 'by the end you can' box");
        const source = document.querySelector(".callout.source");
        assert.ok(source, "missing the primary source box");
        assert.ok(source.querySelector('a[href^="http"]'), "the primary source box needs a link");
        const ask = document.querySelector(".callout.ask");
        assert.ok(ask, "missing the reminder to ask the AI tutor");
        assert.ok(ask.querySelector('a[href*="tutor.html"]'), "the reminder should link to the tutor page");
      });

      it("cites its sources", () => {
        const external = document.querySelectorAll('main a[href^="http"]');
        assert.ok(external.length >= 5, `only ${external.length} external citations`);
      });

      it("ends with retrieval practice of at least four questions", () => {
        const quizzes = quizzesOf(document);
        assert.equal(quizzes.length, 1, "expected exactly one quiz");
        assert.ok((quizzes[0]?.questions.length ?? 0) >= 4, "a lesson quiz needs at least four questions");
      });

      it("links onward: glossary and the neighbouring pages", () => {
        assert.ok(document.querySelector('a[href^="../reference/glossary.html"]'), "link the glossary");
        assert.ok(document.querySelector(".pager a"), "missing pager");
      });

      it("leaves the assignment unsolved", () => {
        assert.doesNotMatch(lesson.html, ASSIGNMENT_ANSWER, "lessons must not give away the assignment");
      });
    });
  }
});

describe("every demonstration", () => {
  it("there are five demonstrations, numbered in order", () => {
    assert.equal(demos.length, 5, `found ${demos.length} demonstrations`);
    demos.forEach((demo, index) => {
      const expected = String(index + 1).padStart(4, "0");
      assert.ok(basename(demo.file).startsWith(`${expected}-`), `${demo.name} should start with ${expected}-`);
    });
  });

  for (const demo of demos) {
    it(`${demo.name} gives numbered steps and the transcript of a real run`, () => {
      assert.ok(demo.document.querySelector("main ol"), "missing the numbered steps");
      assert.ok(demo.document.querySelector(".transcript"), "missing a recorded transcript");
      assert.ok(demo.document.querySelector(".pager a"), "missing pager");
      assert.doesNotMatch(demo.html, ASSIGNMENT_ANSWER, "demonstrations must not give away the assignment");
    });
  }
});

describe("the site as a whole", () => {
  it("has no unfinished markers left in any page", () => {
    for (const page of pages) {
      assert.doesNotMatch(page.html, /TODO|FIXME|\bTK\b|lorem ipsum/iu, `${page.name} still has a placeholder`);
    }
  });

  it("shows no real account, address or private repository in any page", () => {
    // Also allowed, because the pattern below reads them as addresses: the made-up connection
    // strings that Neon's own documentation uses (password@host.neon.tech) and package@version.
    const allowedEmail =
      /@(users\.noreply\.github\.com|example\.(?:invalid|com|org))$|^git@github\.com$|@[a-z0-9.-]+\.neon\.tech$|@\d+(?:\.\d+)+$/u;
    for (const page of pages) {
      // The recordings ran against a temporary database. Its endpoint name is replaced by
      // ep-example-123456 on every page, and no page names the owner's own project or team.
      assert.doesNotMatch(page.html, /ep-square-fog|hidden-queen|br-small-butterfly/iu, `${page.name} shows the recording's real endpoint`);
      assert.doesNotMatch(page.html, /maddog|swimbot\.vercel\.app/iu, `${page.name} names a real team or deployment`);
      assert.doesNotMatch(page.html, /npg_[A-Za-z0-9]{6,}/u, `${page.name} shows what looks like a database password`);
      // A recording's home folder must be the placeholder `you`, never the recording machine's
      // own user name. Real email addresses are caught by the allow-list below.
      assert.doesNotMatch(page.html, /[A-Za-z]:\\Users\\(?!you\\)|\/Users\/(?!you\/)/u, `${page.name} shows a real home folder, not C:\\Users\\you`);
      assert.doesNotMatch(page.html, /acatlin/iu, `${page.name}: transcripts must say YOUR-NAME, not a real account`);
      for (const [email] of page.html.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/gu)) {
        assert.match(email, allowedEmail, `${page.name} shows an email address: ${email}`);
      }
      assert.doesNotMatch(page.html, /\u001b/u, `${page.name} still has terminal colour codes in a transcript`);
    }
  });

  it("shows the same navigation, in the same order, on every page", () => {
    const navOf = (document: Document): string[] =>
      [...document.querySelectorAll(".site-nav a")].map(
        (link) => `${link.textContent?.trim()} -> ${(link.getAttribute("href") ?? "").replace(/^\.\.\//u, "")}`,
      );
    const [first, ...rest] = pages;
    assert.ok(first, "no pages");
    const expected = navOf(first.document);
    assert.equal(expected.length, 8, "the navigation should have eight links");
    for (const page of rest) {
      assert.deepEqual(navOf(page.document), expected, `${page.name} has a different navigation`);
    }
  });

  it("marks at most one navigation link as current on each page", () => {
    for (const page of pages) {
      assert.ok(page.document.querySelectorAll(".site-nav a[aria-current]").length <= 1, page.name);
    }
  });

  it("defines each glossary term once, in a fixed list of fifty", () => {
    const glossary = pages.find((page) => page.name === "reference/glossary.html");
    assert.ok(glossary, "reference/glossary.html is missing");
    const ids = [...glossary.document.querySelectorAll("dl.glossary dt[id]")].map((term) => term.id);
    assert.equal(ids.length, 50, `found ${ids.length} terms`);
    assert.equal(new Set(ids).size, ids.length, "a term is defined twice");
    const indexed = [...glossary.document.querySelectorAll('nav[aria-label="Glossary index"] a')].map((link) =>
      (link.getAttribute("href") ?? "").slice(1),
    );
    assert.deepEqual([...indexed].sort(), [...ids].sort(), "the index should list every term once");
  });

  it("gives the tutor page a section for each concept that the lessons link to", () => {
    const tutor = pages.find((page) => page.name === "tutor.html");
    assert.ok(tutor, "tutor.html is missing");
    for (const anchor of ["why-postgres", "connecting", "schema", "queries", "tools", "branches"]) {
      const section = tutor.document.getElementById(anchor);
      assert.ok(section, `tutor.html has no #${anchor}`);
      assert.ok(tutor.document.getElementById(`prompt-${anchor}`)?.querySelector("pre"), `no prompt for #${anchor}`);
    }
  });

  const KIT_ASSIGNMENTS = [{ table: "rubric-a1", folder: "a1-pool-length" }] as const;

  for (const { table, folder } of KIT_ASSIGNMENTS) {
    it(`keeps the rubric for ${folder} on the assignments page in step with the kit's RUBRIC.md`, () => {
      const assignments = pages.find((page) => page.name === "assignments.html");
      assert.ok(assignments, "assignments.html is missing");
      const onPage = [...assignments.document.querySelectorAll(`#${table} tbody tr`)].map((row) => [
        row.querySelector("th")?.textContent?.trim() ?? "",
        Number(row.querySelector("td")?.textContent ?? Number.NaN),
      ]);
      const inKit = [
        ...readFileSync(join(ROOT, "starter-kit", "assignments", folder, "RUBRIC.md"), "utf8").matchAll(
          /^\| \*\*(.+?)\*\* \| (\d+) \|/gmu,
        ),
      ].map((match) => [match[1], Number(match[2])]);
      assert.ok(inKit.length >= 5, "could not read the criteria from RUBRIC.md");
      assert.deepEqual(onPage, inKit);
      assert.equal(
        onPage.reduce((sum, [, points]) => sum + Number(points), 0),
        100,
        "rubric points must add up to 100",
      );
    });
  }

  it("gives each prompt builder a marker that its prompt contains, and cases that exist", () => {
    for (const page of pages) {
      for (const builder of page.document.querySelectorAll<HTMLElement>(".prompt-builder")) {
        const pre = page.document.getElementById(builder.dataset["for"] ?? "")?.querySelector("pre");
        assert.ok(pre, `${page.name}: the builder's data-for must name a .prompt block`);
        const marker = builder.dataset["marker"] ?? "";
        assert.ok(marker.length > 0 && (pre.textContent ?? "").includes(marker), `${page.name}: marker not found in the prompt`);
        for (const option of builder.querySelectorAll("option")) {
          if (option.value !== "") {
            assert.ok(page.document.getElementById(option.value), `${page.name}: no element with id ${option.value}`);
          }
        }
      }
    }
  });
});
