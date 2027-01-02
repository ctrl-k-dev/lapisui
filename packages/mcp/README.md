# @ctrl-k/lapis-mcp

An [MCP](https://modelcontextprotocol.io) server that gives coding agents the Lapis design system: every component with usage guidance, props, accessibility notes and ready-to-paste code; the guides, foundations and example apps; the tokens; the usage rules; and a reviewer that checks generated code against them.

It answers from a prebuilt index (`data/index.json`), so it runs offline with no API keys.

## Setup

The server speaks stdio by default. `LAPIS_DOCS_URL` sets the docs site used in links (default `http://localhost:5173`).

### Claude Code

```bash
claude mcp add lapis -- npx -y @ctrl-k/lapis-mcp
```

Or check a project config into the repo as `.mcp.json`:

```json
{
  "mcpServers": {
    "lapis": {
      "command": "npx",
      "args": ["-y", "@ctrl-k/lapis-mcp"],
      "env": { "LAPIS_DOCS_URL": "https://lapis.example.com" }
    }
  }
}
```

### Cursor

`.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global), same shape as `.mcp.json` above.

### VS Code

`.vscode/mcp.json`:

```json
{
  "servers": {
    "lapis": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@ctrl-k/lapis-mcp"]
    }
  }
}
```

### Codex

```bash
codex mcp add lapis -- npx -y @ctrl-k/lapis-mcp
```

which writes `[mcp_servers.lapis]` to `~/.codex/config.toml`.

### Streamable HTTP

```bash
npx @ctrl-k/lapis-mcp --http --port 3333   # http://127.0.0.1:3333/mcp, stateless
```

`--host 0.0.0.0` exposes it beyond localhost; `--docs-url <url>` overrides `LAPIS_DOCS_URL`.

### In this repository

The root `.mcp.json` runs the server from source (`node packages/mcp/src/cli.ts`), so it needs `pnpm install` but no build. Node 22.18 or newer is required to run TypeScript directly, and relative imports in `src` must include the `.ts` extension.

## Tools

| Tool | Input | Returns |
| --- | --- | --- |
| `list_components` | `category?` | slug, name, description, category, tags and import line for every component |
| `get_component` | `slug`, `include?` (`usage`, `anatomy`, `props`, `a11y`, `scenarios`, `code`), `format?` | the full component doc; scenario code includes its imports |
| `search` | `query`, `kinds?` (`component`, `article`, `token`, `rule`), `limit?` | ranked hits with a `why` snippet and `docsUrl` |
| `get_article` | `slug`, `section?`, `format?` | a guide, foundation or example as text sections |
| `get_tokens` | `group?`, `theme?` | semantic tokens (light/dark, CSS variable, utilities) and primitives |
| `review_code` | `code?` or `files?`, `filename?` | `findings[]` (`ruleId`, `severity`, `line`, `column`, `message`, `suggestion`, `docsUrl`), `score` 0–100, `summary`, `topSuggestions` |

Resources: `lapis://index`, `lapis://components/{slug}`, `lapis://articles/{slug}`, `lapis://rules`.
Prompts: `use-lapis` (conventions, composition, accessibility, where to look) and `review-with-lapis` (runs `review_code` and asks for a fix).

Search uses [MiniSearch](https://github.com/lucaong/minisearch) with field boosts (name > tags > description > usage > body), fuzzy and prefix matching, a few synonyms (modal → dialog, dropdown → menu) and a bonus for hits that match more of the query.

## review_code

1. Runs Oxlint with [`@ctrl-k/lapis-oxlint-config`](../oxlint-config) (the `@shadcn/lint` plugin plus the Lapis rules). Snippets are written to a temporary directory; files are linted in place.
2. Parses the TSX with `oxc-parser` and checks what lint rules can't: internal `@ctrl-k/lapis-react/components/*` and vendored `@/components/ui/*` imports, names `@ctrl-k/lapis` doesn't export, `*Content` overlays without their `*Title`, icon-only buttons without `aria-label`, icons in buttons without `data-icon`, sized icons inside components, unlabelled `Input`/`Textarea`/`Select`/`Checkbox`/`Switch`, raw `Input` inside `InputGroup`, `loading`/`isLoading` on `Button`, `asChild`, `TabsTrigger` outside `TabsList`, items outside their group, `Avatar` without `AvatarFallback`, chevrons turned by hand from `data-panel-open` inside `CollapsibleTrigger` (use `CollapsibleIndicator`), `space-x/y-*`, raw palette and `dark:` colors, `suppressHydrationWarning` on `<html>` (use `ThemeHtml`), `z-*` on overlays, and `w-N h-N` / truncate shorthands.

Every finding names a rule from `lapis://rules`. Errors cost 12 points, warnings 4, info 1, at most 30 per rule. Bare JSX snippets are accepted (wrapped before parsing, positions mapped back), and lint noise that only means "this is a fragment" (unused imports, undefined helpers) is dropped for them.

Theme tokens: Oxlint runs with the preset as the config, so its `settings.shadcn.themeImports` applies and Lapis tokens count next to an app's own `@theme` tokens. For `files`, `@shadcn/lint` finds the app's stylesheet from each file's nearest `package.json` (or `components.json`), so color classes are checked against the app's real theme. A `code` snippet is linted alone in a temporary directory with no stylesheet: Lapis tokens are not reported, but app tokens are not checked either (a misspelled `bg-promtion-on` passes). Review files on disk to check app tokens.

Limits: the checks are static and per file. They can't follow props across files, see labels wired at runtime or judge rendered contrast, so a high score is not an accessibility audit.

## Programmatic use

```ts
import { createServer } from "@ctrl-k/lapis-mcp"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"

await createServer({ docsUrl: "https://lapis.example.com" }).connect(new StdioServerTransport())
```

`createSearch`, `createReviewer`, `loadIndex` and `startHttpServer` are exported too.

## The index

`data/index.json` is generated by `apps/docs/scripts/generate-mcp-index.mjs`, which loads the docs registry with Vite's `runnerImport`, evaluates each scenario's code with its default control values, renders the guide, foundation and example pages with `renderToStaticMarkup` and splits them into sections, and adds the tokens (`@ctrl-k/lapis-tokens`) and the rules (`apps/docs/scripts/mcp-rules.mjs`, checked against the Oxlint preset). The docs build runs it; to regenerate by hand:

```bash
pnpm --filter @ctrl-k/lapis-docs mcp-index
```

The file is committed and only rewritten when its content changes.

## Development

```bash
pnpm --filter @ctrl-k/lapis-mcp build      # vite lib build + d.ts
pnpm --filter @ctrl-k/lapis-mcp test       # search, review, tools, and a stdio round trip
npx @modelcontextprotocol/inspector node packages/mcp/dist/cli.js
```

Logs go to stderr; stdout is reserved for the protocol.
