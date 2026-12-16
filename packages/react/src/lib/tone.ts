/**
 * A categorical tone: one of five accent colors for items that must be told
 * apart (a release, a team, a project), not for status. `data-tone="1"` …
 * `"5"` on any element sets `--tone` (and `bg-tone`, `text-tone`,
 * `border-tone`, ...) for it and everything inside it. Tone N has the hue of
 * `--chart-N`, at a lightness that reaches 3:1 as a graphic and 4.5:1 as text
 * on the page and behind `tone-foreground` text, in both themes.
 */
export type Tone = 1 | 2 | 3 | 4 | 5
