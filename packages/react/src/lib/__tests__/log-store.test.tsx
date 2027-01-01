import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { StrictMode, useEffect, useSyncExternalStore } from "react";
import { createLogStore, type LogStore } from "@ctrl-k/lapis-react/lib/log-store";
import { logViewerIdle } from "@ctrl-k/lapis-react/lib/log-viewer-testing";
import { attachLogEngine, createLogEngine, type LogEngineScope } from "@ctrl-k/lapis-react/lib/log-engine";
import { useLogStore } from "@ctrl-k/lapis-react/hooks/use-log-store";

const stores: LogStore[] = [];
const make = (...args: Parameters<typeof createLogStore>) => {
  const s = createLogStore(...args);
  stores.push(s);
  return s;
};
afterEach(() => {
  for (const s of stores.splice(0)) s.destroy();
});

const lines = (s: LogStore) =>
  Array.from({ length: s.mirror.lineCount }, (_, k) => s.mirror.getLine(s.mirror.firstLine + k));

function streamOf(parts: (string | Uint8Array)[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const p of parts) controller.enqueue(typeof p === "string" ? enc.encode(p) : p);
      controller.close();
    },
  });
}

const HELM = [
  "helm upgrade shop charts/shop --wait",
  "coalesce.go:286: warning: cannot overwrite table with non table for shop.resources (map[])",
  "2026-12-31T10:11:12Z coalesce.go:286: warning: cannot overwrite table",
  "see the warning: below",
  "foo.go:12: this is not a warning",
  "src/a.c:3:5: error: expected ';'",
].join("\n") + "\n";

describe("log store (main-thread fallback)", () => {
  it("counts warnings behind a file:line location", async () => {
    const store = make();
    store.append(HELM);
    await logViewerIdle(store);
    expect(store.mode).toBe("main");
    expect(store.mirror.markers.count("warning")).toBe(2);
    expect(store.mirror.markers.count("error")).toBe(1);
  });
  it("runs on the main thread in jsdom", async () => {
    const store = make();
    expect(store.mode).toBe("idle");
    store.append("INFO one\nERROR two\n");
    store.append("open");
    await logViewerIdle(store);
    expect(store.mode).toBe("main");
    expect(lines(store)).toEqual(["INFO one", "ERROR two", "open"]);
    expect(store.nextMarker(-1)).toBe(1);
    expect(store.mirror.getMarker(1)?.label).toBe("Error");
  });

  it("is idle right away with nothing to do", async () => {
    await expect(logViewerIdle(make())).resolves.toBeUndefined();
  });

  it("searches and filters", async () => {
    const store = make();
    store.append("alpha\nbeta\nALPHA beta\n");
    store.search("alpha");
    store.setFilter({ onlyMatches: true });
    await logViewerIdle(store);
    expect(store.mirror.search.count).toBe(2);
    expect(store.mirror.viewSize).toBe(2);
    expect(store.mirror.viewLine(1)).toBe(2);
    store.clearSearch();
    await logViewerIdle(store);
    expect(store.mirror.viewSize).toBe(3);
  });

  it("reports an invalid regex through onError", async () => {
    const store = make();
    const errors: string[] = [];
    store.onError((e) => errors.push(e.message));
    store.append("x\n");
    store.search("[", { regex: true });
    await logViewerIdle(store);
    expect(store.mirror.search.error).toBeTruthy();
    expect(errors).toHaveLength(1);
  });

  it("loads a ReadableStream, a Response, a Blob and an async iterable", async () => {
    const enc = new TextEncoder();
    const bytes = enc.encode("ü line\n");
    const sources = [
      () => streamOf(["a\n", bytes.slice(0, 1), bytes.slice(1), "tail"]),
      () => new Response(streamOf(["a\n", bytes, "tail"])),
      () => new Blob(["a\n", bytes, "tail"]),
      () =>
        (async function* () {
          yield "a\n";
          yield bytes;
          yield "tail";
        })(),
    ];
    for (const [i, source] of sources.entries()) {
      const store = make();
      store.load(source());
      await logViewerIdle(store);
      expect([i, ...lines(store)]).toEqual([i, "a", "ü line", "tail"]);
      expect(store.mirror.hasOpenLine).toBe(false);
    }
  });

  it("surfaces stream errors", async () => {
    const store = make();
    const onError = vi.fn();
    store.onError(onError);
    store.load(
      new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode("ok\n"));
          c.error(new Error("network down"));
        },
      }),
    );
    await logViewerIdle(store);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "network down" }));
    expect(store.error?.message).toBe("network down");
  });

  it("applies retention options", async () => {
    const store = make({ maxLines: 100 });
    for (let i = 1; i <= 5000; i++) store.append(`line ${i}\n`);
    await logViewerIdle(store);
    expect(store.mirror.lineCount).toBeLessThan(200);
    expect(store.mirror.firstLineNumber).toBeGreaterThan(1);
    expect(store.mirror.getLine(store.mirror.firstLine)).toBe(`line ${store.mirror.firstLineNumber}`);
  });

  it("clear stops a load and empties the log", async () => {
    const store = make();
    store.append("a\n");
    await logViewerIdle(store);
    store.clear();
    store.append("b\n");
    await logViewerIdle(store);
    expect(lines(store)).toEqual(["b"]);
  });
});

describe("worker protocol", () => {
  // A fake Worker wired to attachLogEngine in-process, with structured clone.
  class FakeWorker {
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: ErrorEvent) => void) | null = null;
    private listener: ((e: MessageEvent) => void) | null = null;
    constructor() {
      const scope: LogEngineScope = {
        postMessage: (msg) => {
          const data = structuredClone(msg);
          setTimeout(() => this.onmessage?.({ data } as MessageEvent), 0);
        },
        addEventListener: (_type, l) => {
          this.listener = l;
        },
      };
      attachLogEngine(scope, createLogEngine({ chunkBytes: 64 }));
    }
    postMessage(msg: unknown) {
      const data = structuredClone(msg);
      setTimeout(() => this.listener?.({ data } as MessageEvent), 0);
    }
    terminate() {}
  }

  it("works through a custom engine factory (copy mode)", async () => {
    const store = make({ engine: () => new FakeWorker() as unknown as Worker });
    vi.stubGlobal("Worker", FakeWorker);
    try {
      const want = Array.from({ length: 50 }, (_, i) => `WARN row ${i}`);
      store.append(want.join("\n") + "\n");
      store.search("row 4");
      await logViewerIdle(store);
      expect(store.mode).toBe("worker");
      expect(lines(store)).toEqual(want);
      expect(store.mirror.markers.count("warning")).toBe(50);
      expect(store.mirror.search.count).toBe(11);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("counts warnings behind a file:line location in the worker", async () => {
    const store = make({ engine: () => new FakeWorker() as unknown as Worker });
    vi.stubGlobal("Worker", FakeWorker);
    try {
      store.append(HELM);
      await logViewerIdle(store);
      expect(store.mode).toBe("worker");
      expect(store.mirror.markers.count("warning")).toBe(2);
      expect(store.mirror.markers.count("error")).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("falls back to the main thread when the worker fails to load", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    class BrokenWorker {
      onmessage: unknown = null;
      onerror: ((e: Partial<ErrorEvent>) => void) | null = null;
      constructor() {
        setTimeout(() => this.onerror?.({ message: "blocked by CSP" }), 0);
      }
      postMessage() {}
      terminate() {}
    }
    vi.stubGlobal("Worker", BrokenWorker);
    try {
      const store = make();
      store.append("x\ny\n");
      await logViewerIdle(store);
      expect(store.mode).toBe("main");
      expect(lines(store)).toEqual(["x", "y"]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]![0])).toMatch(/worker-src[\s\S]*engine/);
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
  });
});

describe("useLogStore", () => {
  function Viewer({ text, onStore }: { text: string; onStore: (s: LogStore) => void }) {
    const store = useLogStore({ text, markers: [{ match: "deploy", label: "Deploy" }] });
    useSyncExternalStore(store.subscribe, store.getSnapshot);
    useEffect(() => {
      onStore(store);
    }, [store, onStore]);
    return <div data-testid="count">{store.mirror.lineCount}</div>;
  }

  it("loads text and survives StrictMode remounts", async () => {
    let store: LogStore | undefined;
    render(
      <StrictMode>
        <Viewer text={"a\nstart deploy\nc"} onStore={(s) => {
          store = s;
        }} />
      </StrictMode>,
    );
    if (!store) throw new Error("no store");
    await logViewerIdle(store);
    expect(await screen.findByTestId("count")).toHaveTextContent("3");
    expect(store.mirror.getMarker(1)?.label).toBe("Deploy");
    expect(lines(store)).toEqual(["a", "start deploy", "c"]);
  });
});
