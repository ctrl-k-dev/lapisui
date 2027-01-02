/**
 * Syntax highlighting for Code, on `@pierre/highlights`. Nothing of the package
 * is imported statically: `loadHighlighter` fetches it after mount.
 */
import type { Language, LiveTokenizer, Theme, ThemedToken } from "@pierre/highlights/core";

declare const process: { env: { NODE_ENV?: string } };

/** A stretch of a line up to `end`, and its scope, such as `keyword.import`. */
export type CodeRun = readonly [end: number, scope: string];

export interface CodeLexer {
  /** Runs of a line, or undefined when there are none for it. */
  runs(line: number): readonly CodeRun[] | undefined;
}

export interface Highlighter {
  /** Lexes all of `code` now. */
  lex(code: string): CodeLexer;
  /** Lexes in the background, as far as `want` asks. Needs `large`. */
  live?(code: string, onReady: () => void): LiveLexer;
}

/** Longer lines are one plain run, so minified code isn't an element per token. */
const MAX_LINE_LENGTH = 2000;

const PREFIX = "--";
let theme: Theme | undefined;
/** A theme that colours every scope with its own name, for code-theme.ts to look up. */
function scopeTheme(names: readonly string[]): Theme {
  // One object, because the package caches a prepared theme by identity.
  return (theme ??= {
    name: "scopes",
    appearance: "light",
    cssVariables: { prefix: PREFIX },
    style: { syntax: Object.fromEntries(names.map((name) => [name, { color: name }])) },
  });
}
const scopeOf = (token: ThemedToken) => token.color?.slice(`var(${PREFIX}`.length, -1) ?? "";

// ── Languages ───────────────────────────────────────────────────────────────

type Loader = () => Promise<{ default: Language }>;
const typescript: Loader = () => import("@pierre/highlights/langs/typescript");
const css: Loader = () => import("@pierre/highlights/langs/css");
const shell: Loader = () => import("@pierre/highlights/langs/shellscript");

/**
 * Languages with a small module of their own: label, names and modules. One
 * that embeds others needs theirs too. Any other language, and Markdown, which
 * can embed them all, comes from the module that has every lexer.
 */
const LANGUAGES: [label: string, names: string, ...modules: Loader[]][] = [
  ["TSX", "tsx", typescript],
  ["JSX", "jsx", typescript],
  ["TypeScript", "typescript ts mts cts", typescript],
  ["JavaScript", "javascript js mjs cjs", typescript],
  ["JSON", "json jsonc", () => import("@pierre/highlights/langs/json")],
  ["CSS", "css", css],
  ["SCSS", "scss", () => import("@pierre/highlights/langs/scss")],
  ["HTML", "html htm", () => import("@pierre/highlights/langs/html"), typescript, css],
  ["XML", "xml svg", () => import("@pierre/highlights/langs/xml")],
  ["Bash", "bash", shell],
  ["Shell", "shell sh zsh shellscript console shellsession", shell],
  ["YAML", "yaml yml", () => import("@pierre/highlights/langs/yaml")],
  ["TOML", "toml", () => import("@pierre/highlights/langs/toml")],
  ["Dockerfile", "dockerfile docker containerfile", () => import("@pierre/highlights/langs/docker")],
  ["Terraform", "terraform tf hcl tfvars", () => import("@pierre/highlights/langs/terraform")],
  ["SQL", "sql", () => import("@pierre/highlights/langs/sql")],
  ["GraphQL", "graphql gql", () => import("@pierre/highlights/langs/graphql")],
  ["Diff", "diff patch", () => import("@pierre/highlights/langs/diff")],
  ["Python", "python py", () => import("@pierre/highlights/langs/python")],
  ["Go", "go golang", () => import("@pierre/highlights/langs/go")],
  ["Rust", "rust rs", () => import("@pierre/highlights/langs/rust")],
  ["Ruby", "ruby rb", () => import("@pierre/highlights/langs/ruby")],
  ["Java", "java", () => import("@pierre/highlights/langs/java")],
  ["C", "c h", () => import("@pierre/highlights/langs/c")],
  ["C++", "cpp c++ cc cxx hpp", () => import("@pierre/highlights/langs/cpp")],
  ["C#", "csharp c# cs", () => import("@pierre/highlights/langs/csharp")],
  ["Markdown", "markdown md"],
];
const BY_NAME = new Map(
  LANGUAGES.flatMap((language) => language[1].split(" ").map((name) => [name, language] as const)),
);
/** Nothing to highlight. `ansi` would also remove escape sequences from the text. */
const PLAIN = new Set(["", "text", "txt", "plain", "plaintext", "ansi"]);

/** The language as the badge shows it. Names Lapis has no label for stay as given. */
export function languageLabel(language: string): string {
  return BY_NAME.get(language.toLowerCase())?.[0] ?? language;
}

// ── Loading ─────────────────────────────────────────────────────────────────

/** `null` when the language has no lexer. A failed load leaves no entry, so the next mount retries. */
const loaded = new Map<string, Highlighter | null>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let warned = false;

const keyOf = (name: string, large: boolean) => `${large ? "large" : "small"}:${name}`;

/** The highlighter, if it has loaded. */
export function getHighlighter(language: string | undefined, large: boolean): Highlighter | undefined {
  return (language && loaded.get(keyOf(language.toLowerCase(), large))) || undefined;
}

/** Calls `listener` whenever a highlighter has loaded. */
export function subscribeHighlighters(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Loads the highlighter for a language, once. `large` also gives it `live`. Never rejects. */
export function loadHighlighter(language: string, large: boolean): Promise<void> {
  const name = language.toLowerCase();
  const key = keyOf(name, large);
  if (PLAIN.has(name) || loaded.has(key)) return Promise.resolve();
  let promise = loading.get(key);
  if (!promise) {
    const [, , ...modules] = BY_NAME.get(name) ?? ["", ""];
    promise = (modules.length > 0 && !large ? loadSmall(name, modules) : loadAll(name))
      .then((highlighter) => {
        loaded.set(key, highlighter);
        for (const listener of listeners) listener();
      })
      .catch((error: unknown) => {
        if (process.env.NODE_ENV === "production" || warned) return;
        warned = true;
        console.warn(
          "[Code] The syntax highlighter didn't load, so code stays plain. A Content-Security-Policy needs 'wasm-unsafe-eval' in script-src.",
          error,
        );
      })
      .finally(() => loading.delete(key));
    loading.set(key, promise);
  }
  return promise;
}

async function loadSmall(name: string, loaders: Loader[]): Promise<Highlighter> {
  const [{ createHighlighter, tokenNames }, ...modules] = await Promise.all([
    import("@pierre/highlights/core"),
    ...loaders.map((load) => load()),
  ]);
  const options = { lang: name, theme: scopeTheme(tokenNames), tokenizeMaxLineLength: MAX_LINE_LENGTH };
  const highlighter = await createHighlighter({ langs: modules.map((m) => m.default), themes: [options.theme] });
  return { lex: (code) => lexerOf(highlighter.codeToTokens(lexable(code), options).tokens) };
}

async function loadAll(name: string): Promise<Highlighter | null> {
  // Asked first, so that a name without a lexer doesn't download them all.
  if (!BY_NAME.has(name) && !(await import("@pierre/highlights/core")).isSupportedLanguage(name)) return null;
  const all = await import("@ctrl-k/lapis-react/lib/code-highlight-all");
  // The package's type has every name. This one is checked above.
  const lang = name as "plain";
  const options = { lang, theme: scopeTheme(all.tokenNames), tokenizeMaxLineLength: MAX_LINE_LENGTH };
  // Compiles the module, so a CSP that forbids it fails here.
  all.codeToTokens("", options);
  return {
    lex: (code) => lexerOf(all.codeToTokens(lexable(code), options).tokens),
    live: (code, onReady) =>
      new LiveLexer(
        // No range, or it would lex everything now.
        (source) => new all.LiveTokenizer({ ...options, code: source, renderRange: [0, 0] }),
        code,
        onReady,
      ),
  };
}

// ── Lexing ──────────────────────────────────────────────────────────────────

/** A lone CR isn't a line break here, but `LiveTokenizer` takes it for one. */
const lexable = (code: string) => (code.includes("\r") ? code.replace(/\r(?!\n)/g, " ") : code);

function toRuns(tokens: readonly ThemedToken[]): CodeRun[] {
  let end = 0;
  return tokens.map((token) => [(end += token.content.length), scopeOf(token)]);
}

function lexerOf(tokens: ThemedToken[][]): CodeLexer {
  const runs: CodeRun[][] = [];
  return { runs: (line) => tokens[line] && (runs[line] ??= toRuns(tokens[line])) };
}

/** How often to check whether the background has lexed far enough. */
const POLL_MS = 16;

/**
 * Lexes a large file up to the lines in view, then pauses. The tokenizer works
 * in 1 ms slices and builds token objects only for the lines asked for. It
 * doesn't say how far it is, and its `onDeferTokenize` would build the tokens
 * of every line, so a timer checks whether the last wanted line has records.
 * It holds its own WebAssembly memory, so it must be disposed.
 */
export class LiveLexer implements CodeLexer {
  #tokenizer: LiveTokenizer | undefined;
  #code: string;
  #wanted = 0;
  /** The first and last line appended to. Until nothing is pending, these and lines between can have old tokens. */
  #stale = { from: Infinity, to: -1 };
  #timer: ReturnType<typeof setTimeout> | undefined;
  #onReady: () => void;

  constructor(tokenize: (code: string) => LiveTokenizer, code: string, onReady: () => void) {
    this.#code = lexable(code);
    this.#onReady = onReady;
    this.#tokenizer = tokenize(this.#code);
    this.#tokenizer.pause();
  }

  runs(line: number): readonly CodeRun[] | undefined {
    const tokenizer = this.#tokenizer;
    return tokenizer && line < tokenizer.lineCount ? toRuns(tokenizer.getLineTokens(line).tokens) : undefined;
  }

  /** Takes new text. Appending, as when streaming, keeps the work done. Returns whether the text changed. */
  update(next: string): boolean {
    const tokenizer = this.#tokenizer;
    const code = lexable(next);
    if (!tokenizer || code === this.#code) return false;
    const range = { renderRange: [0, this.#wanted] as const };
    if (code.startsWith(this.#code)) {
      const line = tokenizer.lineCount - 1;
      const end = { line, character: tokenizer.getLineLength(line) };
      tokenizer.applyEdits([{ range: { start: end, end }, newText: code.slice(this.#code.length) }], range);
      this.#stale = { from: Math.min(this.#stale.from, line), to: line };
    } else {
      tokenizer.reset(code, range);
      this.#stale = { from: Infinity, to: -1 };
    }
    this.#code = code;
    this.want(this.#wanted);
    return true;
  }

  /** Asks for the lines before `end`, and calls `onReady` later if they weren't lexed yet. */
  want(end: number): void {
    const tokenizer = this.#tokenizer;
    if (!tokenizer) return;
    this.#wanted = end;
    clearTimeout(this.#timer);
    if (this.#ready(tokenizer)) return tokenizer.pause();
    tokenizer.resume();
    const check = () => {
      if (!this.#ready(tokenizer)) {
        this.#timer = setTimeout(check, POLL_MS);
        return;
      }
      tokenizer.pause();
      this.#onReady();
    };
    this.#timer = setTimeout(check, 0);
  }

  #ready(tokenizer: LiveTokenizer): boolean {
    if (!tokenizer.pendingTokenization) {
      this.#stale = { from: Infinity, to: -1 };
      return true;
    }
    const end = Math.min(this.#wanted, tokenizer.lineCount);
    // A lexed line has records, unless it is empty, and so have all before it.
    for (let line = end - 1; line >= 0; line--) {
      if (line >= this.#stale.from && line <= this.#stale.to) return false;
      if (tokenizer.getLineLength(line) === 0) continue;
      const lexed = tokenizer.getLineRecords(line).data.length > 0;
      if (lexed && line > this.#stale.to) this.#stale = { from: Infinity, to: -1 };
      return lexed;
    }
    return true;
  }

  dispose(): void {
    clearTimeout(this.#timer);
    this.#tokenizer?.dispose();
    this.#tokenizer = undefined;
  }
}
