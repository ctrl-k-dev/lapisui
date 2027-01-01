import { describe, expect, it } from "vitest";
import { syntaxSpans } from "@ctrl-k/lapis-react/lib/log-syntax";

const kinds = (s: string) => syntaxSpans(s).map((x) => `${x.kind}:${s.slice(x.start, x.end)}`);

describe("syntaxSpans", () => {
  it("finds nothing in plain text", () => {
    expect(syntaxSpans("just some words")).toEqual([]);
  });
  it("colours levels", () => {
    expect(kinds("ERROR boom")).toEqual(["error:ERROR"]);
    expect(kinds("WARN careful")).toEqual(["warn:WARN"]);
    expect(kinds("INFO hi DEBUG there")).toEqual(["muted:INFO", "muted:DEBUG"]);
    expect(kinds("tests PASS ✓")).toEqual(["success:PASS", "success:✓"]);
    expect(kinds("panic: oops")).toEqual(["error:panic"]);
  });
  it("colours lowercase level words where the detector reads them", () => {
    expect(kinds("coalesce.go:286: warning: cannot overwrite table")).toEqual(["warn:warning"]);
    expect(kinds("Error: UPGRADE FAILED: timed out")).toEqual(["error:Error", "error:FAILED"]);
    expect(kinds("warning: unused variable")).toEqual(["warn:warning"]);
    expect(kinds("error[E0308]: mismatched types")).toEqual(["error:error"]);
    expect(kinds("src/a.c:3:5: error: expected")).toEqual(["link:src/a.c:3:5", "error:error"]);
    expect(kinds("a.c:1:10: fatal error: foo.h: No such file")).toEqual(["error:fatal"]);
    expect(kinds("2026-12-31T10:11:12Z coalesce.go:286: warning: x")).toEqual(["muted:2026-12-31T10:11:12Z", "warn:warning"]);
    expect(kinds("10:11:12 coalesce.go:286: Warning: x")).toEqual(["muted:10:11:12", "warn:Warning"]);
    expect(kinds("[helm] coalesce.go:286: warning: x")).toEqual(["warn:warning"]);
    expect(kinds("  info: starting")).toEqual(["muted:info"]);
    expect(kinds("[Error] nope")).toEqual(["error:[Error]"]);
    expect(kinds("npm ERR! code ELIFECYCLE")).toEqual(["error:ERR"]);
  });
  it("leaves prose that mentions a level word plain", () => {
    expect(kinds("see the warning: below")).toEqual([]);
    expect(kinds("at step:3 warning signs")).toEqual([]);
    expect(kinds("foo.go:12: this is not a warning")).toEqual([]);
    expect(kinds("localhost:8080: warning: not a file")).toEqual([]);
    expect(kinds("warnings: 3")).toEqual([]);
    expect(kinds("Errors: 0")).toEqual([]);
    expect(kinds("eRRor: mixed case")).toEqual([]);
    expect(kinds("the error: later")).toEqual([]);
  });
  it("colours timestamps, urls and paths", () => {
    expect(kinds("2026-12-17T14:02:31.207Z x")).toEqual(["muted:2026-12-17T14:02:31.207Z"]);
    expect(kinds("at 14:02:31 now")).toEqual(["muted:14:02:31"]);
    expect(kinds("see https://example.com/a?b=1 ok")).toContain("link:https://example.com/a?b=1");
    expect(kinds("src/lib/foo.ts:12:5")).toEqual(["link:src/lib/foo.ts:12:5"]);
  });
  it("colours strings, numbers, ids and keys", () => {
    expect(kinds('say "hi there"')).toEqual(['string:"hi there"']);
    expect(kinds("took 143 ms and 2.4 MB")).toEqual(["number:143 ms", "number:2.4 MB"]);
    expect(kinds("id 3f2a9b1c-1111-2222-3333-444455556666")).toEqual(["id:3f2a9b1c-1111-2222-3333-444455556666"]);
    expect(kinds("host 10.0.0.1:8080")).toEqual(["id:10.0.0.1:8080"]);
    expect(kinds("sha deadbeef1234")).toEqual(["id:deadbeef1234"]);
    expect(kinds("a=1 b=x")).toEqual(["key:a", "key:b"]);
    expect(kinds('{"level":"info"}')).toEqual(['key:"level"', 'string:"info"']);
  });
  it("colours methods and status codes", () => {
    expect(kinds("GET /x 200 5ms")).toEqual(["method:GET", "status-ok:200", "number:5ms"]);
    expect(kinds("POST /y 503 ")).toEqual(["method:POST", "status-error:503"]);
  });
  it("returns ordered, non-overlapping spans", () => {
    const spans = syntaxSpans('2026-12-17T14:02:31Z ERROR GET /a 500 12ms id="x y" https://a.b/c');
    for (let i = 1; i < spans.length; i++) expect(spans[i].start).toBeGreaterThanOrEqual(spans[i - 1].end);
  });
  it("stays fast on pathological 100k-character lines", () => {
    const bad = ["a/".repeat(50_000), "a".repeat(100_000), '"'.repeat(100_000), '\\"'.repeat(50_000), "1.".repeat(50_000),
      "a=b ".repeat(25_000), "deadbeef".repeat(12_500), "00:00:".repeat(16_000), "http://".repeat(14_000), "a/b/c:".repeat(16_000),
      "warning:".repeat(12_500), "a.go:1: warning: ".repeat(6_000), `${"a.".repeat(50_000)}:1: warning:`, `${"[x] ".repeat(25_000)}a.go:1: warning:`,
      `10:11:12 ${"a".repeat(100_000)}`, `${"1".repeat(100_000)}:2: error:`];
    const start = performance.now();
    for (const s of bad) syntaxSpans(s);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
