import { useEffect, useRef, useState } from "react";
import {
  createLogStore,
  type LogSource,
  type LogStore,
  type LogStoreOptions,
} from "@ctrl-k/lapis-react/lib/log-store";

/** Options for `useLogStore`. */
export interface UseLogStoreOptions extends LogStoreOptions {
  /** A stream, `fetch` response, `Blob`/`File` or async iterable to read. */
  source?: LogSource | null;
  /** Static text. Replaces the log whenever it changes. */
  text?: string;
}

// Rules are compared by value, so inline arrays don't restart work.
function optionsKey(o: LogStoreOptions): string {
  return JSON.stringify([
    o.maxLines,
    o.maxBytes,
    o.maxMatches,
    o.detectors,
    (o.markers ?? []).map((r) => [
      typeof r.match === "string" ? r.match : `/${r.match.source}/${r.match.flags}`,
      r.label,
    ]),
  ]);
}

/**
 * Creates a log store for the lifetime of the component. Push sources
 * (WebSocket, SSE) call `store.append(chunk)`; streams and responses go in
 * `source`. The store is destroyed on unmount.
 */
export function useLogStore(options: UseLogStoreOptions = {}): LogStore {
  const { source, text, engine, ...engineOptions } = options;
  const [store] = useState(() => createLogStore({ ...engineOptions, engine }));
  const key = optionsKey(engineOptions);
  const appliedKey = useRef(key);
  const loaded = useRef<LogSource | null>(null);

  useEffect(() => store.retain(), [store]);

  useEffect(() => {
    if (appliedKey.current === key) return;
    appliedKey.current = key;
    store.setOptions(engineOptions);
    // `key` covers every engine option by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, key]);

  useEffect(() => {
    if (text === undefined) return;
    store.clear();
    store.append(text);
    store.end();
  }, [store, text]);

  useEffect(() => {
    // StrictMode runs effects twice; a stream can only be read once.
    if (!source || loaded.current === source) return;
    if (loaded.current) store.clear();
    loaded.current = source;
    store.load(source);
  }, [store, source]);

  return store;
}
