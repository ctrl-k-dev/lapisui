import { fileURLToPath } from "node:url"

import { loadIndex } from "../src/data"

export const BASE = "https://lapis.test"
export const index = loadIndex()
export const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))
