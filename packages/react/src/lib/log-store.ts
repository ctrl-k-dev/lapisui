/**
 * LogViewer store: the client for the log engine. Runs the engine in the
 * shipped worker when it can and falls back to the main thread (in 8 ms
 * slices) when there is no `Worker` (SSR, jsdom) or the worker fails to load.
 * Either way the API and the `mirror` behave the same.
 */
import { LogMirror } from "@ctrl-k/lapis-react/lib/log-mirror";
import type {
  LogCommand,
  LogEngineOptions,
  LogFilter,
  LogHostMessage,
  LogMarkerKind,
  LogSearchOptions,
} from "@ctrl-k/lapis-react/lib/log-chunk";
import type { LogEngineHost } from "@ctrl-k/lapis-react/lib/log-engine";

declare const process: { env: { NODE_ENV?: string } };

/** Where log bytes come from. */
export type LogSource =
  | ReadableStream<Uint8Array>
  | Response
  | Blob
  | AsyncIterable<string | Uint8Array>;

/** Options for `createLogStore`. */
export interface LogStoreOptions extends LogEngineOptions {
  /**
   * Worker factory for the engine, for apps whose bundler cannot load the
   * shipped worker or that need custom parsing (`createLogEngine`). `false`
   * runs the engine on the main thread.
   */
  engine?: (() => Worker) | false;
}

/** A log store. Create one with `createLogStore` or `useLogStore`. */
export interface LogStore {
  /** Read-only data for rendering. */
  readonly mirror: LogMirror;
  /** Appends text or UTF-8 bytes. Lines end at `\n`. */
  append(data: string | Uint8Array): void;
  /** Ends input: an unterminated last line becomes a full line. */
  end(): void;
  /** Reads a source to the end (then calls `end`). */
  load(source: LogSource): void;
  /** Drops every line, marker and search result, and stops loading. */
  clear(): void;
  /** Searches the whole log; results stream into `mirror.matches`. */
  search(query: string, options?: LogSearchOptions): void;
  clearSearch(): void;
  /** Filters the view by level and/or search matches. `null` shows all. */
  setFilter(filter: LogFilter | null): void;
  setOptions(options: LogEngineOptions): void;
  /** Next (`dir` 1) or previous (-1) marked line from `fromLine`, or -1. */
  nextMarker(fromLine: number, kinds?: readonly LogMarkerKind[], dir?: 1 | -1): number;
  /** Subscribes to changes (for `useSyncExternalStore`). */
  subscribe(cb: () => void): () => void;
  /** Changes on every update. */
  getSnapshot(): number;
  /** Listens for stream, worker and search errors. */
  onError(cb: (error: Error) => void): () => void;
  /** The last error, or `null`. */
  readonly error: Error | null;
  /** `"worker"`, `"main"`, or `"idle"` before the engine starts. */
  readonly mode: "idle" | "worker" | "main";
  /** Resolves when everything sent so far is indexed, searched and filtered. */
  whenIdle(): Promise<void>;
  /** Stops the engine and any loads. */
  destroy(): void;
  /** Keeps the store alive; the returned release destroys it once unused. */
  retain(): () => void;
}

let warned = false;
function warnWorker(cause: unknown) {
  if (warned || process.env.NODE_ENV === "production") return;
  warned = true;
  console.warn(
    "LogViewer: the log engine worker failed to load, so it runs on the main thread (slower on big logs). " +
      "Check your Content-Security-Policy `worker-src` and that your bundler handles " +
      'module workers (`new Worker` with an `import.meta.url` URL), or pass the `engine` prop with your own worker factory.',
    cause,
  );
}

function defaultWorker(): Worker {
  return new Worker(new URL("./log-engine.worker.js", import.meta.url), { type: "module" });
}

const isWholeBuffer = (a: Uint8Array) =>
  a.buffer instanceof ArrayBuffer && a.byteOffset === 0 && a.byteLength === a.buffer.byteLength;

/** Creates a log store. The engine starts on the first command. */
export function createLogStore(options: LogStoreOptions = {}): LogStore {
  const { engine: engineFactory, ...engineOptions } = options;
  const mirror = new LogMirror();
  mirror.ruleLabels = (engineOptions.markers ?? []).map((r) => r.label);

  let mode: LogStore["mode"] = "idle";
  let worker: Worker | null = null;
  let host: LogEngineHost | null = null;
  let ready = false;
  let destroyed = false;
  let queue: { cmd: LogCommand; transfer: Transferable[] }[] = [];
  let sent = 0;
  let acked = 0;
  let engineIdle = true;
  let mainLoads = 0;
  let loadGen = 0;
  let error: Error | null = null;
  let refs = 0;
  const errorListeners = new Set<(e: Error) => void>();
  let idleWaiters: (() => void)[] = [];
  const activeReaders = new Set<{ cancel(): unknown }>();

  const isIdle = () =>
    mainLoads === 0 && (mode === "idle" || (ready && queue.length === 0 && acked === sent && engineIdle));
  const checkIdle = () => {
    if (!isIdle() || !idleWaiters.length) return;
    const w = idleWaiters;
    idleWaiters = [];
    for (const resolve of w) resolve();
  };

  function emitError(e: Error) {
    error = e;
    for (const cb of errorListeners) cb(e);
    mirror.notify();
    checkIdle();
  }

  function handle(msg: LogHostMessage) {
    if (destroyed) return;
    if (msg.t === "update") {
      acked = msg.u.ack;
      engineIdle = msg.u.idle;
      mirror.apply(msg.u);
      if (msg.u.search?.error) emitError(new Error(msg.u.search.error));
      checkIdle();
    } else if (msg.t === "error") {
      emitError(new Error(msg.message));
    }
  }

  function startMain() {
    mode = "main";
    ready = false;
    void import("@ctrl-k/lapis-react/lib/log-engine").then((m) => {
      if (destroyed) return;
      const engine = m.createLogEngine({ memory: "shared" });
      host = m.createLogEngineHost(engine, handle, { sliceMs: 8, frameMs: 16 });
      ready = true;
      drain();
    });
  }

  function start() {
    if (mode !== "idle" || destroyed) return;
    const canWorker = engineFactory !== false && typeof Worker === "function";
    if (!canWorker) return startMain();
    try {
      worker = engineFactory ? engineFactory() : defaultWorker();
    } catch (e) {
      if (!engineFactory) warnWorker(e);
      else emitError(e instanceof Error ? e : new Error(String(e)));
      return startMain();
    }
    mode = "worker";
    worker.onmessage = (e: MessageEvent<LogHostMessage>) => {
      if (e.data.t === "ready") {
        ready = true;
        drain();
      } else handle(e.data);
    };
    worker.onerror = (e: ErrorEvent) => {
      if (!ready) {
        // Never started: run on the main thread with the queued commands.
        e.preventDefault?.();
        warnWorker(e.message || e);
        worker?.terminate();
        worker = null;
        mode = "idle";
        startMain();
      } else {
        emitError(new Error(`LogViewer worker crashed: ${e.message}`));
      }
    };
  }

  function drain() {
    const q = queue;
    queue = [];
    for (const { cmd, transfer } of q) deliver(cmd, transfer);
    checkIdle();
  }

  function deliver(cmd: LogCommand, transfer: Transferable[]) {
    if (host) {
      sent++;
      host.receive(cmd);
      return;
    }
    if (!worker) return;
    try {
      worker.postMessage(cmd, transfer);
      sent++;
    } catch (e) {
      // Transferable streams are unsupported here: read on the main thread.
      if (cmd.t === "load") readOnMain(cmd.stream);
      else emitError(e instanceof Error ? e : new Error(String(e)));
    }
  }

  function send(cmd: LogCommand, transfer: Transferable[] = []) {
    if (destroyed) return;
    start();
    if (ready) deliver(cmd, transfer);
    else queue.push({ cmd, transfer });
  }

  function appendBytes(data: string | Uint8Array, owned: boolean) {
    if (typeof data === "string") return send({ t: "append", data });
    const bytes = owned && isWholeBuffer(data) ? data : data.slice();
    send({ t: "append", data: bytes }, [bytes.buffer as ArrayBuffer]);
  }

  async function readOnMain(source: ReadableStream<Uint8Array> | AsyncIterable<string | Uint8Array>) {
    const gen = loadGen;
    mainLoads++;
    try {
      if ("getReader" in source) {
        const reader = source.getReader();
        activeReaders.add(reader);
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done || gen !== loadGen || destroyed) break;
            appendBytes(value, true);
          }
        } finally {
          activeReaders.delete(reader);
        }
      } else {
        for await (const chunk of source) {
          if (gen !== loadGen || destroyed) break;
          appendBytes(chunk, false);
        }
      }
      if (gen === loadGen && !destroyed) send({ t: "end" });
    } catch (e) {
      if (gen === loadGen && !destroyed) emitError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      mainLoads--;
      checkIdle();
    }
  }

  if (Object.keys(engineOptions).length) queue.push({ cmd: { t: "options", options: engineOptions }, transfer: [] });

  const store: LogStore = {
    mirror,
    append(data) {
      appendBytes(data, false);
    },
    end() {
      send({ t: "end" });
    },
    load(input) {
      let source: ReadableStream<Uint8Array> | AsyncIterable<string | Uint8Array>;
      if (typeof Response !== "undefined" && input instanceof Response) {
        if (!input.body) return send({ t: "end" });
        source = input.body;
      } else if (typeof Blob !== "undefined" && input instanceof Blob) {
        const blob = input;
        source =
          typeof blob.stream === "function"
            ? (blob.stream() as ReadableStream<Uint8Array>)
            : (async function* () {
                yield new Uint8Array(await blob.arrayBuffer());
              })();
      } else {
        source = input as ReadableStream<Uint8Array> | AsyncIterable<string | Uint8Array>;
      }
      if ("getReader" in source) {
        start();
        if (mode === "worker") send({ t: "load", stream: source }, [source as unknown as Transferable]);
        else void readOnMain(source);
      } else {
        void readOnMain(source);
      }
    },
    clear() {
      loadGen++;
      for (const r of activeReaders) void Promise.resolve(r.cancel()).catch(() => {});
      error = null;
      send({ t: "clear" });
    },
    search(query, opts) {
      send({ t: "search", query, options: opts });
    },
    clearSearch() {
      send({ t: "search", query: null });
    },
    setFilter(filter) {
      send({ t: "filter", filter });
    },
    setOptions(o) {
      if (o.markers) mirror.ruleLabels = o.markers.map((r) => r.label);
      send({ t: "options", options: o });
    },
    nextMarker(fromLine, kinds, dir = 1) {
      return mirror.nextMarker(fromLine, kinds, dir);
    },
    subscribe: mirror.subscribe,
    getSnapshot: mirror.getSnapshot,
    onError(cb) {
      errorListeners.add(cb);
      return () => errorListeners.delete(cb);
    },
    get error() {
      return error;
    },
    get mode() {
      return mode;
    },
    whenIdle() {
      if (isIdle() || destroyed) return Promise.resolve();
      return new Promise((resolve) => idleWaiters.push(resolve));
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      loadGen++;
      for (const r of activeReaders) void Promise.resolve(r.cancel()).catch(() => {});
      worker?.terminate();
      host?.destroy();
      worker = null;
      host = null;
      queue = [];
      const w = idleWaiters;
      idleWaiters = [];
      for (const resolve of w) resolve();
    },
    retain() {
      refs++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        refs--;
        // Deferred so React StrictMode's unmount/remount keeps the store.
        setTimeout(() => {
          if (refs === 0) store.destroy();
        }, 0);
      };
    },
  };
  return store;
}
