# Component parity

A developer using the published package, reading the docs or asking the Lapis MCP server should receive compatible advice. The implementation defines runtime behavior. The docs registry supplies curated examples and guidance. The MCP index is generated from those sources.

| Change | Review |
| --- | --- |
| New public component or export | Verify intended imports through React and the meta package, registry discovery, a usable scenario, MCP discovery and bundle coverage. |
| Public prop, default or behavior | Compare types and implementation with registry controls, example source, rendered scenarios and MCP guidance. Include an example or regression case that distinguishes old and new behavior when useful. |
| Keyboard, focus or accessible name | Check the relevant guidance and interaction coverage. A static accessibility scan alone cannot verify a keyboard sequence. |
| Token or theme | Trace affected consumers and examples across themes. Check token guidance when the public meaning changes. |
| Internal refactor | Explain why consumer behavior is unchanged. Existing coverage may suffice. |

For example, if Input becomes read-only while remaining focusable, a snippet that sets disabled would teach different keyboard behavior. Check the tab sequence and explain the distinction in the example.

Regenerate with `pnpm --filter @ctrl-k/lapis-docs mcp-index` and commit any resulting change to `packages/mcp/data/index.json`. Edit the source registry or guide to correct advice. A clean rebuild proves freshness only.

In the PR, briefly describe what consumers can do differently, where it is demonstrated, what MCP will tell them and what was verified. Explain any intentional differences.
