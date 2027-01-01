import { describe, expect, it } from "vitest";
import {
  createLogEngine,
  type CreateLogEngineOptions,
} from "@ctrl-k/lapis-react/lib/log-engine";
import { LogMirror } from "@ctrl-k/lapis-react/lib/log-mirror";
import {
  contentStart,
  detectMarker,
  DETECT_ALL,
  measure,
  measured,
  sniffLevel,
} from "@ctrl-k/lapis-react/lib/log-detect";
import { COL_CR, COL_NON_ASCII, LOG_LEVELS } from "@ctrl-k/lapis-react/lib/log-chunk";

const enc = new TextEncoder();

function setup(options: CreateLogEngineOptions = {}) {
  const engine = createLogEngine(options);
  const mirror = new LogMirror();
  mirror.ruleLabels = (options.markers ?? []).map((r) => r.label);
  const run = () => {
    while (engine.step(50));
    mirror.apply(engine.flush());
  };
  const lines = () =>
    Array.from({ length: mirror.lineCount }, (_, k) => mirror.getLine(mirror.firstLine + k));
  const view = () => Array.from({ length: mirror.viewSize }, (_, k) => mirror.viewLine(k));
  const matches = () => Array.from(mirror.matches);
  return { engine, mirror, run, lines, view, matches };
}

describe("ingest", () => {
  it("splits lines, CRLF and an open last line", () => {
    const { engine, mirror, run, lines } = setup();
    engine.append("one\r\ntwo\nthree");
    run();
    expect(lines()).toEqual(["one", "two", "three"]);
    expect(mirror.hasOpenLine).toBe(true);
    engine.append(" more\nfour");
    run();
    expect(lines()).toEqual(["one", "two", "three more", "four"]);
    engine.end();
    run();
    expect(lines()).toEqual(["one", "two", "three more", "four"]);
    expect(mirror.hasOpenLine).toBe(false);
  });

  it("keeps only the text after the last carriage return", () => {
    const { engine, run, lines, mirror } = setup();
    engine.append("10%\r50%\r100%\nok\r\n\rx\nopen\rnow");
    run();
    expect(lines()).toEqual(["100%", "ok", "x", "now"]);
    expect(mirror.getColumns(0)).toBe(4);
  });

  it("strips a leading BOM", () => {
    const { engine, run, lines } = setup();
    engine.append(new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 10]));
    run();
    expect(lines()).toEqual(["a"]);
  });

  it("moves lines whole across chunk boundaries", () => {
    const { engine, run, lines } = setup({ chunkBytes: 64 });
    const want = Array.from({ length: 200 }, (_, i) => `line ${i} ${"x".repeat(i % 37)}`);
    // Uneven pieces so boundaries fall mid-line.
    const text = want.join("\n") + "\n";
    for (let i = 0; i < text.length; i += 13) engine.append(text.slice(i, i + 13));
    run();
    expect(lines()).toEqual(want);
  });

  it("gives a line longer than a chunk its own chunk", () => {
    const { engine, run, lines } = setup({ chunkBytes: 64 });
    const long = "y".repeat(1000);
    engine.append(`a\n${long}\nb\n`);
    run();
    expect(lines()).toEqual(["a", long, "b"]);
  });

  it("handles UTF-8 split across appends at every byte", () => {
    const text = "héllo wörld 🎉 日本語\nnext ✓\n";
    const bytes = enc.encode(text);
    for (let cut = 1; cut < bytes.length; cut++) {
      const { engine, run, lines } = setup({ chunkBytes: 16 });
      engine.append(bytes.slice(0, cut));
      engine.append(bytes.slice(cut));
      run();
      expect(lines()).toEqual(["héllo wörld 🎉 日本語", "next ✓"]);
    }
  });

  it("handles a surrogate pair split across string appends", () => {
    const { engine, run, lines } = setup();
    const s = "a🎉b\n";
    engine.append(s.slice(0, 2));
    engine.append(s.slice(2));
    run();
    expect(lines()).toEqual(["a🎉b"]);
  });

  it("streams deltas that keep the mirror in sync (copy and shared)", () => {
    for (const memory of ["copy", "shared"] as const) {
      const { engine, mirror, lines } = setup({ chunkBytes: 128, memory });
      const want: string[] = [];
      for (let i = 0; i < 300; i++) {
        const l = i % 7 === 0 ? `ERROR item ${i}` : `info item ${i}`;
        want.push(l);
        engine.append(`${l}\n`);
        if (i % 5 === 0) {
          engine.step(50);
          mirror.apply(engine.flush());
        }
      }
      while (engine.step(50));
      mirror.apply(engine.flush());
      expect(lines()).toEqual(want);
      expect(mirror.markers.count("error")).toBe(43);
      expect(mirror.getLevel(7)).toBe("error");
    }
  });

  it("evicts whole chunks and keeps absolute line numbers", () => {
    const { engine, mirror, run, lines } = setup({ chunkBytes: 256, maxLines: 100 });
    for (let i = 1; i <= 1000; i++) engine.append(`line ${i}${i % 50 === 25 ? " ERROR" : ""}\n`);
    run();
    expect(mirror.firstLine).toBeGreaterThan(0);
    expect(mirror.lineCount).toBeGreaterThanOrEqual(100);
    expect(mirror.lineCount).toBeLessThan(200);
    const ls = lines();
    expect(ls[0]).toBe(`line ${mirror.firstLineNumber}`);
    expect(ls[ls.length - 1]).toBe("line 1000");
    // Markers before the retained range are gone; the rest keep absolute lines.
    for (const line of mirror.markers.lines("error")) {
      expect(line).toBeGreaterThanOrEqual(mirror.firstLine);
      expect(mirror.getLine(line)).toMatch(/ERROR$/);
    }
  });

  it("evicts by bytes", () => {
    const { engine, mirror, run } = setup({ chunkBytes: 256, maxBytes: 2000 });
    for (let i = 1; i <= 1000; i++) engine.append(`line ${i}\n`);
    run();
    expect(mirror.firstLine).toBeGreaterThan(0);
    expect(mirror.getLine(mirror.firstLine + mirror.lineCount - 1)).toBe("line 1000");
  });

  it("clears", () => {
    const { engine, run, lines } = setup();
    engine.append("a\nb\n");
    run();
    engine.clear();
    engine.append("c\n");
    run();
    expect(lines()).toEqual(["c"]);
  });
});

const lv = (s: string) => {
  const b = enc.encode(s);
  return LOG_LEVELS[sniffLevel(b, 0, b.length)];
};

describe("level sniff", () => {
  it.each([
    ["ERROR something broke", "error"],
    ["2024-01-02T03:04:05.123Z WARN disk low", "warn"],
    ["2024-01-02 03:04:05,123 INFO started", "info"],
    ["[debug] cache miss", "debug"],
    ["[Error] nope", "error"],
    ["TRACE enter", "trace"],
    ["FATAL out of memory", "fatal"],
    ["\x1b[31mERROR\x1b[0m red", "error"],
    ["error: cannot find module", "error"],
    ["warning: unused variable", "warn"],
    ["Error: boom", "error"],
    ["ts=1 level=warn msg=x", "warn"],
    ['ts=1 level="error" msg=x', "error"],
    ['{"time":1,"level":"error","msg":"x"}', "error"],
    ['{"level": "info", "msg": "x"}', "info"],
    ['{"level":50,"msg":"pino"}', "error"],
    ["::error file=a.ts::bad", "error"],
    ["::warning::careful", "warn"],
    ["##[error]Process failed", "error"],
    ["12:00:01 [main] INFO  com.app - ready", "info"],
    // A level word and a colon right after a compiler-style location.
    ["coalesce.go:286: warning: cannot overwrite table with non table", "warn"],
    ["src/a.c:3:5: error: expected ';'", "error"],
    ["./main.go:12:3: Warning: shadowed", "warn"],
    ["pkg/chart/values.yaml:14: WARNING: deprecated", "warn"],
    ["a.c:1:10: fatal error: foo.h: No such file or directory", "fatal"],
    ["C:\\src\\a.c:3: error: x", "error"],
    ["2026-12-31T10:11:12Z coalesce.go:286: warning: cannot overwrite table", "warn"],
    ["10:11:12 coalesce.go:286: warning: cannot overwrite table", "warn"],
    ["[helm] coalesce.go:286: warning: cannot overwrite table", "warn"],
    ["web-1  | coalesce.go:286: warning: cannot overwrite table", "warn"],
    // A level in the prefix wins over the word after the location.
    ["10:11:12 WARN coalesce.go:286: error: x", "warn"],
    ["web-1 | WARN coalesce.go:286: error: x", "warn"],
    ["2026-12-31T10:11:12Z WARN coalesce.go:286: error: unexpected a | b", "warn"],
    ["\x1b[01m\x1b[Ksrc/a.c:3:5:\x1b[m\x1b[K \x1b[01;35m\x1b[Kwarning:\x1b[m\x1b[K unused", "warn"],
  ])("%s → %s", (line, want) => {
    expect(lv(line)).toBe(want);
  });

  it.each([
    "just a line",
    "this has an error in the middle",
    "information is power",
    "ERRORS are words",
    "my_ERROR_code",
    "infodump",
    // Prose that mentions a level word.
    "see the warning: below",
    "at step:3 warning signs",
    "foo.go:12: this is not a warning",
    "foo.go:12 warning: no colon after the line",
    "localhost:8080: warning: not a file",
    "step:3: warning: not a file",
    "http://example.com/a.go:12: warning: a URL",
    "version 1.2:3: warning: no extension letter",
    "a.go:x: warning: no line number",
    "2026-12-31T10:11:12Z see coalesce.go:286: warning: later in the line",
  ])("no level: %s", (line) => {
    expect(lv(line)).toBeNull();
  });
});

describe("columns", () => {
  const cols = (s: string) => {
    const b = enc.encode(s);
    measure(b, 0, b.length);
    return measured.columns;
  };
  it("counts ASCII, tabs to 8 and skips escapes", () => {
    expect(cols("hello")).toBe(5);
    expect(cols("a\tb")).toBe(9);
    expect(cols("\t")).toBe(8);
    expect(cols("abcdefgh\tx")).toBe(17);
    expect(cols("\x1b[1;31mred\x1b[0m")).toBe(3);
    expect(cols("\x1b]8;;http://x\x07link\x1b]8;;\x1b\\")).toBe(4);
  });
  it("flags non-ASCII and counts code points", () => {
    const c = cols("héllo 🎉");
    expect(c & COL_NON_ASCII).toBeTruthy();
    expect(c & 0xffff).toBe(7);
    expect(cols("plain") & COL_NON_ASCII).toBe(0);
  });
  it("restarts after a carriage return", () => {
    const c = cols("héllo\rabc");
    expect(c & COL_CR).toBeTruthy();
    expect(c & COL_NON_ASCII).toBe(0);
    expect(c & 0xffff).toBe(3);
    expect(measured.visibleStart).toBe(7);
  });
  it("finds where the message starts", () => {
    const b = enc.encode("  \x1b[2m2024-01-02T03:04:05Z\x1b[0m FAIL x");
    expect(String.fromCharCode(b[contentStart(b, 0, b.length)]!)).toBe("F");
  });
});

const marker = (s: string) => {
  const b = enc.encode(s);
  measure(b, 0, b.length);
  return detectMarker(b, 0, b.length, sniffLevel(b, 0, b.length), measured.hints, DETECT_ALL);
};

describe("built-in detectors", () => {
  const kinds = ["", "warning", "error", "exception", "test-failed", "build-failed"];
  it.each([
    ["BUILD FAILED in 3s", "build-failed"],
    ["Build failed with 2 errors", "build-failed"],
    ["error: build failed", "build-failed"],
    ["Compilation failed; see the compiler error output", "build-failed"],
    [" ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL  build failed", "build-failed"],
    ["npm ERR! code ELIFECYCLE", "build-failed"],
    ["make: *** [Makefile:12: all] Error 2", "build-failed"],
    ["make[1]: *** [sub] Error 1", "build-failed"],
    ["##[error]Process completed with exit code 1.", "build-failed"],
    ["Command exited with code 137", "build-failed"],
    [" FAIL  src/app.test.ts > adds", "test-failed"],
    ["\x1b[1m\x1b[41m FAIL \x1b[49m src/app.test.ts", "test-failed"],
    ["FAIL\tgithub.com/acme/pkg\t0.01s", "test-failed"],
    ["--- FAIL: TestThing (0.00s)", "test-failed"],
    ["FAILED tests/test_x.py::test_y - AssertionError", "test-failed"],
    ["not ok 3 - should work", "test-failed"],
    ["  ✗ renders the button", "test-failed"],
    ["  × handles errors 12ms", "test-failed"],
    ["  ✕ adds numbers (3 ms)", "test-failed"],
    ["Tests: 2 failed, 10 passed, 12 total", "test-failed"],
    ["      Tests  1 failed | 4 passed (5)", "test-failed"],
    ["===== 1 failed, 2 passed in 0.12s =====", "test-failed"],
    ["Traceback (most recent call last):", "exception"],
    ['Exception in thread "main" java.lang.NullPointerException', "exception"],
    ["panic: runtime error: index out of range", "exception"],
    ["Unhandled exception. System.InvalidOperationException", "exception"],
    ["Uncaught TypeError: x is not a function", "exception"],
    ["Uncaught (in promise) Error: nope", "exception"],
    ["ERROR request failed", "error"],
    ["FATAL dying", "error"],
    ["::error::bad thing", "error"],
    ["WARN slow", "warning"],
    ["::warning::careful", "warning"],
    ["coalesce.go:286: warning: cannot overwrite table with non table", "warning"],
    ["src/a.c:3:5: error: expected ';'", "error"],
  ])("%s → %s", (line, want) => {
    expect(kinds[marker(line)]).toBe(want);
  });

  it.each([
    "Tests: 0 failed, 10 passed, 10 total",
    "Test Files  0 failed | 3 passed",
    "Process completed with exit code 0.",
    "Command exited with code 0",
    "the build failed to excite anyone",
    "FAILURE is not an option",
    "FAILOVER complete",
    "3 failed attempts to connect",
    "  checking FAIL handling",
    "all tests passed",
    "not ok",
    "TypeError: x is not a function",
    "Exceptional performance",
    "a panic: in the middle",
    "  ✓ passes",
  ])("no marker: %s", (line) => {
    expect(marker(line)).toBe(0);
  });

  it("marks an Error: header as an exception only when a frame follows", () => {
    const { engine, mirror, run } = setup();
    engine.append(
      [
        "TypeError: x is not a function",
        "    at foo (/app/a.js:1:2)",
        "    at bar (/app/b.js:3:4)",
        "TypeError: no frame",
        "next line",
        "Error: plain",
        "    at baz (c.js:1:1)",
        "java.lang.IllegalStateException: bad",
        "\tat com.acme.Main.run(Main.java:10)",
        "Error: no stack here",
        "",
      ].join("\n"),
    );
    run();
    expect(mirror.getMarker(0)?.kind).toBe("exception");
    expect(mirror.getMarker(1)).toBeNull();
    expect(mirror.getMarker(2)).toBeNull();
    expect(mirror.getMarker(3)).toBeNull();
    expect(mirror.getMarker(5)?.kind).toBe("exception");
    expect(mirror.getMarker(7)?.kind).toBe("exception");
    expect(mirror.getMarker(9)?.kind).toBe("error");
    expect(Array.from(mirror.markers.lines("exception"))).toEqual([0, 5, 7]);
    expect(Array.from(mirror.markers.lines("error"))).toEqual([9]);
  });

  it("upgrades a header whose frame arrives in a later flush", () => {
    const { engine, mirror, run } = setup();
    engine.append("Error: late\n");
    run();
    expect(mirror.getMarker(0)?.kind).toBe("error");
    engine.append("    at x (y.js:1:1)\n");
    run();
    expect(mirror.getMarker(0)?.kind).toBe("exception");
    expect(mirror.markers.count("error")).toBe(0);
    expect(mirror.markers.count("exception")).toBe(1);
  });

  it("marks Python tracebacks once", () => {
    const { engine, mirror, run } = setup();
    engine.append(
      'Traceback (most recent call last):\n  File "a.py", line 1, in <module>\n    x()\nValueError: bad\n',
    );
    run();
    expect(mirror.listMarkers().map((m) => [m.line, m.kind])).toEqual([[0, "exception"]]);
  });

  it("narrows and disables detectors", () => {
    const text = "ERROR a\nWARN b\nFAIL c\n";
    const only = setup({ detectors: ["warning"] });
    only.engine.append(text);
    only.run();
    expect(only.mirror.listMarkers().map((m) => m.kind)).toEqual(["warning"]);
    const none = setup({ detectors: false });
    none.engine.append(text);
    none.run();
    expect(none.mirror.listMarkers()).toEqual([]);
    expect(none.mirror.getLevel(0)).toBe("error");
  });

  it("applies app rules, which win over built-ins", () => {
    const { engine, mirror, run } = setup({
      markers: [
        { match: /Deploy (\S+) failed/, kind: "custom", label: "Deploy failed" },
        { match: "MIGRATION", label: "Migration" },
      ],
    });
    engine.append("ERROR Deploy web failed\nrunning MIGRATION 4\nDeploy ok\n");
    run();
    expect(mirror.getMarker(0)).toEqual({ line: 0, kind: "custom", label: "Deploy failed" });
    expect(mirror.getMarker(1)).toEqual({ line: 1, kind: "custom", label: "Migration" });
    expect(mirror.getMarker(2)).toBeNull();
    expect(mirror.markers.count("custom")).toBe(2);
  });

  it("rescans when rules change", () => {
    const { engine, mirror, run } = setup();
    engine.append("ERROR a\nhello deploy\n");
    run();
    engine.setOptions({ markers: [{ match: "deploy", label: "Deploy" }], detectors: false });
    mirror.ruleLabels = ["Deploy"];
    run();
    expect(mirror.listMarkers()).toEqual([{ line: 1, kind: "custom", label: "Deploy" }]);
  });

  it("finds next and previous markers", () => {
    const { engine, mirror, run } = setup();
    engine.append("ok\nERROR 1\nok\nWARN 2\nok\nFAIL 3\n");
    run();
    expect(mirror.nextMarker(-1)).toBe(1);
    expect(mirror.nextMarker(1)).toBe(3);
    expect(mirror.nextMarker(1, ["test-failed"])).toBe(5);
    expect(mirror.nextMarker(5)).toBe(-1);
    expect(mirror.nextMarker(5, undefined, -1)).toBe(3);
    expect(mirror.nextMarker(3, ["error"], -1)).toBe(1);
    expect(engine.markers.next(0)).toBe(1);
  });
});

describe("filters", () => {
  const text = ["INFO a", "ERROR b", "DEBUG c", "WARN d", "plain e", "ERROR f", "INFO g"].join("\n") + "\n";

  it("is the identity with no filter", () => {
    const { engine, mirror, run, view } = setup();
    engine.append(text);
    run();
    expect(mirror.filtered).toBe(false);
    expect(view()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("filters by level, including lines with no level", () => {
    const { engine, run, view } = setup();
    engine.append(text);
    engine.setFilter({ levels: ["error", "warn"] });
    run();
    expect(view()).toEqual([1, 3, 5]);
    engine.setFilter({ levels: ["none", "debug"] });
    run();
    expect(view()).toEqual([2, 4]);
    engine.setFilter(null);
    run();
    expect(view()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("shows only matches with context, incrementally", () => {
    const { engine, mirror, run, view } = setup();
    engine.append(text);
    engine.search("e", { caseSensitive: true });
    engine.setFilter({ onlyMatches: true });
    run();
    expect(view()).toEqual([4]);
    engine.setFilter({ onlyMatches: true, context: 1 });
    run();
    expect(view()).toEqual([3, 4, 5]);
    engine.append("x\ny\nz e\nw\n");
    run();
    expect(view()).toEqual([3, 4, 5, 8, 9, 10]);
    expect(mirror.viewPosition(9)).toBe(4);
    expect(mirror.viewPosition(7)).toBe(3);
  });

  it("combines level filter and matches", () => {
    const { engine, run, view } = setup();
    engine.append(text);
    engine.search("f");
    engine.setFilter({ onlyMatches: true, levels: ["error"] });
    run();
    expect(view()).toEqual([5]);
  });

  it("drops evicted view entries", () => {
    const { engine, mirror, run, view } = setup({ chunkBytes: 128, maxLines: 64 });
    engine.setFilter({ levels: ["error"] });
    for (let i = 0; i < 2000; i++) engine.append(i % 10 === 0 ? `ERROR ${i}\n` : `INFO ${i}\n`);
    run();
    const v = view();
    expect(v[0]).toBeGreaterThanOrEqual(mirror.firstLine);
    expect(v[v.length - 1]).toBe(1990);
    expect(v.every((l) => mirror.getLine(l).startsWith("ERROR"))).toBe(true);
  });

  it("drops view entries evicted before they were flushed", () => {
    // The view indexes lines, then more input evicts them, all between two
    // flushes. Slice timing decides this in a busy stream; force it here.
    for (const memory of ["copy", "shared"] as const) {
      const { engine, mirror, view } = setup({ chunkBytes: 128, maxLines: 64, memory });
      engine.setFilter({ levels: ["error"] });
      for (let i = 0; i < 500; i++) engine.append(i % 10 === 0 ? `ERROR ${i}\n` : `INFO ${i}\n`);
      while (engine.step(50));
      for (let i = 500; i < 2000; i++) engine.append(i % 10 === 0 ? `ERROR ${i}\n` : `INFO ${i}\n`);
      while (engine.step(50));
      mirror.apply(engine.flush());
      const v = view();
      expect(v[0]).toBeGreaterThanOrEqual(mirror.firstLine);
      expect(v[v.length - 1]).toBe(1990);
      expect(v.every((l) => mirror.getLine(l).startsWith("ERROR"))).toBe(true);
    }
  });
});

describe("search", () => {
  const text = "Hello world\nhello World\nworldwide hello\nnaïve wörld wörld\nnothing\n";

  it("finds case-sensitive literals on bytes", () => {
    const { engine, run, matches, mirror } = setup();
    engine.append(text);
    engine.search("world", { caseSensitive: true });
    run();
    expect(matches()).toEqual([0, 6, 11, 2, 0, 5]);
    expect(mirror.search).toMatchObject({ count: 2, done: true, capped: false, error: null });
  });

  it("maps non-ASCII lines to UTF-16 columns", () => {
    const { engine, run, matches } = setup();
    engine.append("🎉 ab 🎉 ab\nnaïve wörld\n");
    engine.search("ab", { caseSensitive: true });
    run();
    expect(matches()).toEqual([0, 3, 5, 0, 9, 11]);
    engine.search("wörld", { caseSensitive: true });
    run();
    expect(matches()).toEqual([1, 6, 11]);
  });

  it("is case-insensitive by default", () => {
    const { engine, run, matches } = setup();
    engine.append(text);
    engine.search("WORLD");
    run();
    expect(matches()).toEqual([0, 6, 11, 1, 6, 11, 2, 0, 5]);
  });

  it("matches whole words", () => {
    const { engine, run, matches } = setup();
    engine.append(text);
    engine.search("world", { wholeWord: true });
    run();
    expect(matches()).toEqual([0, 6, 11, 1, 6, 11]);
    engine.search("wörld", { wholeWord: true });
    run();
    expect(matches()).toEqual([3, 6, 11, 3, 12, 17]);
  });

  it("runs regular expressions with per-line anchors", () => {
    const { engine, run, matches, mirror } = setup();
    engine.append(text);
    engine.search("^h\\w+", { regex: true });
    run();
    expect(matches()).toEqual([0, 0, 5, 1, 0, 5]);
    engine.search("l+", { regex: true, caseSensitive: true });
    run();
    expect(mirror.matchCount).toBe(8);
    expect(Array.from(mirror.getMatches(0))).toEqual([2, 4, 9, 10]);
  });

  it("reports an invalid regex", () => {
    const { engine, run, mirror } = setup();
    engine.append(text);
    engine.search("(", { regex: true });
    run();
    expect(mirror.search.error).toMatch(/./);
    expect(mirror.matchCount).toBe(0);
  });

  it("searches only the visible part after a carriage return", () => {
    const { engine, run, matches } = setup();
    engine.append("abc\rxabc\n");
    engine.search("abc", { caseSensitive: true });
    run();
    expect(matches()).toEqual([0, 1, 4]);
    engine.search("abc");
    run();
    expect(matches()).toEqual([0, 1, 4]);
  });

  it("searches appended lines incrementally", () => {
    const { engine, run, mirror } = setup({ chunkBytes: 64 });
    engine.search("needle");
    for (let i = 0; i < 50; i++) {
      engine.append(i % 5 === 0 ? `a needle ${i}\n` : `hay ${i}\n`);
      if (i % 7 === 0) run();
    }
    run();
    expect(mirror.search.count).toBe(10);
    expect(mirror.matchIndexAt(11)).toBe(3);
  });

  it("stops at maxMatches", () => {
    const { engine, run, mirror } = setup({ maxMatches: 5 });
    engine.append("a a a\na a a\na a a\n");
    engine.search("a", { caseSensitive: true });
    run();
    expect(mirror.search).toMatchObject({ count: 5, capped: true, done: true });
    expect(mirror.matchCount).toBe(5);
  });

  it("cancels the old scan when a new query starts", () => {
    const { engine, mirror } = setup({ chunkBytes: 4096 });
    for (let i = 0; i < 20000; i++) engine.append(`row ${i} alpha beta\n`);
    while (engine.step(50));
    const g1 = engine.search("alpha");
    engine.step(0);
    const g2 = engine.search("beta", { caseSensitive: true });
    expect(g2).toBeGreaterThan(g1);
    while (engine.step(50));
    mirror.apply(engine.flush());
    expect(mirror.search.gen).toBe(g2);
    expect(mirror.search.count).toBe(20000);
    expect(mirror.matches[1]).toBe(mirror.getLine(0).indexOf("beta"));
  });

  it("clears with a null query", () => {
    const { engine, run, mirror } = setup();
    engine.append(text);
    engine.search("hello");
    run();
    engine.search(null);
    run();
    expect(mirror.matchCount).toBe(0);
    expect(mirror.search.done).toBe(true);
  });
});

describe("exceptions behind line prefixes", () => {
  const kindsOf = (text: string) => {
    const { engine, mirror, run } = setup();
    engine.append(text.endsWith("\n") ? text : `${text}\n`);
    run();
    return mirror.listMarkers().map((m) => [m.line, m.kind]);
  };

  it.each([
    [
      "ISO timestamp + level",
      "2026-12-17T14:02:34.105Z ERROR TypeError: x is not a function\n2026-12-17T14:02:34.106Z     at foo (/app/a.ts:1:2)\n2026-12-17T14:02:34.106Z     at bar (/app/b.ts:3:4)",
    ],
    [
      "date and time + bracketed level",
      "2026-12-17 14:02:34,105 [ERROR] java.lang.IllegalStateException: bad\n2026-12-17 14:02:34,106 [ERROR] \tat com.acme.Main.run(Main.java:10)",
    ],
    ["HH:mm:ss.SSS + tag", "14:02:34.105 [api] Error: boom\n14:02:34.106 [api]     at handler (src/api.ts:12:7)"],
    ["epoch ms", "1765980154105 TypeError: nope\n1765980154106     at x (y.js:1:1)"],
    ["epoch seconds with fraction", "1765980154.105 TypeError: nope\n1765980154.106     at x (y.js:1:1)"],
    ["docker compose", "web-1  | TypeError: nope\nweb-1  |     at x (/srv/y.js:1:1)"],
    ["k8s tag", "[pod/api-7f9c/app] RangeError: too big\n[pod/api-7f9c/app]     at /srv/z.js:4:2"],
    ["several tags", "[2026-12-17 14:02:34] [worker-3] WARN SyntaxError: bad\n[2026-12-17 14:02:34] [worker-3] WARN     at parse (p.js:9:1)"],
  ])("%s", (_name, text) => {
    expect(kindsOf(text)).toEqual([[0, "exception"]]);
  });

  it.each([
    [
      "ISO timestamp",
      '2026-12-17T14:02:34Z Traceback (most recent call last):\n2026-12-17T14:02:34Z   File "app.py", line 3, in <module>\n2026-12-17T14:02:34Z     main()\n2026-12-17T14:02:34Z ValueError: bad',
    ],
    [
      "time + level + tag",
      '14:02:34 ERROR [app] Traceback (most recent call last):\n14:02:34 ERROR [app]   File "app.py", line 3, in <module>\n14:02:34 ERROR [app] ValueError: bad',
    ],
    ["docker", 'api-1  | Traceback (most recent call last):\napi-1  |   File "a.py", line 1, in <module>\napi-1  | KeyError: \'x\''],
  ])("python traceback: %s", (_name, text) => {
    // The traceback header is the exception; the frames and the final error line add none.
    expect(kindsOf(text).filter(([, k]) => k === "exception")).toEqual([[0, "exception"]]);
  });

  it.each([
    ["header without a frame", "2026-12-17T14:02:34.105Z TypeError: x\n2026-12-17T14:02:34.106Z next thing"],
    ["prose 'at' after a timestamp", "12:00:01 TypeError: x\n12:00:02 at noon we retry"],
    ["one space after a prefix", "web-1  | TypeError: x\nweb-1  | at the door (really)"],
    ["indented 'at' without a location", "TypeError: x\n    at some point later"],
    ["'File' without a line reference", 'Error: x\n  File "notes.txt" was missing'],
    ["prefix only, no error name", "2026-12-17T14:02:34Z [api] request done\n2026-12-17T14:02:34Z     at foo (a.js:1:1)"],
  ])("no exception: %s", (_name, text) => {
    expect(kindsOf(text).filter(([, k]) => k === "exception")).toEqual([]);
  });

  it("still sniffs plain Error: headers as errors", () => {
    expect(kindsOf("2026-12-17T14:02:34Z Error: boom\n2026-12-17T14:02:34Z done")).toEqual([[0, "error"]]);
  });
});
