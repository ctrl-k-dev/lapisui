/**
 * Structured-log helpers for the LogViewer: JSON lines, logfmt, dotted paths,
 * cell formatting and the `fields` mapping. Pure functions, no React.
 */

/** How a grid cell shows its value. */
export type CellFormat = "text" | "time" | "number" | "json";

/** Field names for the three parts of a structured line. Each is a dotted path. */
export interface LogFields {
  level?: string;
  timestamp?: string;
  message?: string;
}

/** A structured line split into its known parts and the rest. */
export interface LogRecordParts {
  level?: string;
  timestamp?: unknown;
  message?: string;
  /** Other top-level fields as `key=value` text, in source order. */
  rest: [key: string, value: string][];
}

const pathCache = new Map<string, (string | number)[]>();

function parsePath(path: string): (string | number)[] {
  let segs = pathCache.get(path);
  if (segs) return segs;
  segs = [];
  const re = /([^.[\]]+)|\[(\d+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(path)) !== null) segs.push(m[2] !== undefined ? Number(m[2]) : m[1]);
  if (pathCache.size > 500) pathCache.clear();
  pathCache.set(path, segs);
  return segs;
}

/**
 * Reads a dotted path with array indexes: `"user.id"`, `"items[0].sku"`.
 * A key that exists as-is (such as `"a.b"`) wins over the split path.
 * Returns `undefined` when any step is missing.
 */
export function getPath(value: unknown, path: string): unknown {
  if (value === null || typeof value !== "object") return undefined;
  if (Object.prototype.hasOwnProperty.call(value, path)) return (value as Record<string, unknown>)[path];
  let cur: unknown = value;
  for (const seg of parsePath(path)) {
    if (cur === null || typeof cur !== "object") return undefined;
    if (typeof seg === "number") {
      if (!Array.isArray(cur)) return undefined;
      cur = cur[seg];
    } else {
      if (!Object.prototype.hasOwnProperty.call(cur, seg)) return undefined;
      cur = (cur as Record<string, unknown>)[seg];
    }
  }
  return cur;
}

/**
 * Parses one JSON-lines row. Returns `undefined` for anything that is not a
 * JSON object. Lines whose first non-space character is not `{` are rejected
 * without calling `JSON.parse`.
 */
export function parseJsonLine(text: string): Record<string, unknown> | undefined {
  let i = 0;
  while (i < text.length && text.charCodeAt(i) <= 32) i++;
  if (text.charCodeAt(i) !== 123) return undefined;
  try {
    const v: unknown = JSON.parse(text);
    return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Parses a logfmt line (`level=info msg="hello world" took=3ms`). Quoted
 * values may contain spaces and `\"`. A bare key gets the value `"true"`.
 * Returns `undefined` when the line has no `key=value` pair, so plain text
 * is not mistaken for logfmt.
 */
export function parseLogfmt(text: string): Record<string, string> | undefined {
  if (text.indexOf("=") < 0) return undefined;
  const out: Record<string, string> = {};
  const n = text.length;
  let i = 0;
  let pairs = 0;
  while (i < n) {
    while (i < n && text.charCodeAt(i) <= 32) i++;
    const ks = i;
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c <= 32 || c === 61) break;
      i++;
    }
    if (i === ks) {
      i++;
      continue;
    }
    const key = text.slice(ks, i);
    if (text.charCodeAt(i) !== 61) {
      out[key] = "true";
      continue;
    }
    i++;
    pairs++;
    if (text.charCodeAt(i) === 34) {
      i++;
      let v = "";
      let s = i;
      while (i < n && text.charCodeAt(i) !== 34) {
        if (text.charCodeAt(i) === 92 && i + 1 < n) {
          v += text.slice(s, i) + text[i + 1];
          i += 2;
          s = i;
        } else i++;
      }
      out[key] = v + text.slice(s, i);
      i++;
    } else {
      const vs = i;
      while (i < n && text.charCodeAt(i) > 32) i++;
      out[key] = text.slice(vs, i);
    }
  }
  return pairs > 0 ? out : undefined;
}

const timeFormats = new Map<string, Intl.DateTimeFormat>();
const numberFormats = new Map<string, Intl.NumberFormat>();

function toDate(value: unknown): Date | undefined {
  let d: Date;
  if (typeof value === "number") d = new Date(Math.abs(value) < 1e11 ? value * 1000 : value);
  else if (typeof value === "string" && value !== "") {
    d = /^\d+(?:\.\d+)?$/.test(value) ? toDate(Number(value)) ?? new Date(NaN) : new Date(value);
  } else if (value instanceof Date) d = value;
  else return undefined;
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Turns a value into cell text.
 *
 * - `text`: strings as-is, numbers and booleans as text, objects as JSON,
 *   missing values as an empty string.
 * - `time`: a clock time with milliseconds (`14:02:31.207`). Numbers under
 *   1e11 are epoch seconds, larger ones epoch milliseconds. Unparseable
 *   values fall back to `text`.
 * - `number`: locale-grouped digits.
 * - `json`: compact JSON.
 */
export function formatCell(value: unknown, format: CellFormat = "text", locale?: string): string {
  if (value === undefined || value === null) return "";
  if (format === "json") return safeStringify(value);
  if (format === "time") {
    const d = toDate(value);
    if (d) {
      const key = locale ?? "";
      let f = timeFormats.get(key);
      if (!f) {
        f = new Intl.DateTimeFormat(locale, {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          fractionalSecondDigits: 3,
          hour12: false,
        });
        timeFormats.set(key, f);
      }
      return f.format(d);
    }
  } else if (format === "number") {
    const num = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
    if (!Number.isNaN(num)) {
      const key = locale ?? "";
      let f = numberFormats.get(key);
      if (!f) {
        f = new Intl.NumberFormat(locale);
        numberFormats.set(key, f);
      }
      return f.format(num);
    }
  }
  if (typeof value === "string") return value;
  if (typeof value === "object") return safeStringify(value);
  return String(value);
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return String(value);
  }
}

const DEFAULT_LEVEL = ["level", "severity", "lvl", "levelname", "log.level"];
const DEFAULT_TIME = ["ts", "time", "timestamp", "@timestamp", "t"];
const DEFAULT_MESSAGE = ["msg", "message", "log", "event"];

function pick(rec: Record<string, unknown>, explicit: string | undefined, fallbacks: string[]): [string, unknown] | undefined {
  const names = explicit ? [explicit] : fallbacks;
  for (const name of names) {
    const v = getPath(rec, name);
    if (v !== undefined && v !== null) return [name, v];
  }
  return undefined;
}

/**
 * Splits a parsed record (JSON or logfmt) into level, timestamp, message and
 * the remaining top-level fields. Without `fields`, common names are tried
 * (`level`/`severity`, `ts`/`time`/`timestamp`, `msg`/`message`).
 */
export function readFields(record: Record<string, unknown>, fields?: LogFields): LogRecordParts {
  const lv = pick(record, fields?.level, DEFAULT_LEVEL);
  const ts = pick(record, fields?.timestamp, DEFAULT_TIME);
  const msg = pick(record, fields?.message, DEFAULT_MESSAGE);
  const used = new Set<string>([lv?.[0] ?? "", ts?.[0] ?? "", msg?.[0] ?? ""]);
  const rest: [string, string][] = [];
  for (const key of Object.keys(record)) {
    if (!used.has(key)) rest.push([key, formatCell(record[key], "text")]);
  }
  return {
    level: lv ? String(lv[1]) : undefined,
    timestamp: ts?.[1],
    message: msg ? formatCell(msg[1], "text") : undefined,
    rest,
  };
}
