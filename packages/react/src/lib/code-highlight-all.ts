// Every lexer in one WebAssembly module (~233 kB min+gzip), only ever loaded with
// import(). The package's URL form of the module is 45 kB smaller, but Vite's
// dependency pre-bundling breaks `new URL("pkg/file", import.meta.url)` in a
// published library. The themes the package also exports are tree-shaken,
// which scripts/bundle-check.mjs checks.
export { codeToTokens, LiveTokenizer, tokenNames } from "@pierre/highlights";
