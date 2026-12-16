import { Timestamp, TimestampProvider } from "@ctrl-k/lapis-react/components/timestamp"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

/** Every demo measures from this time, so the docs and their screenshots never drift. */
const NOW = "2026-12-15T15:00:00Z"
const now = Date.parse(NOW)
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const AGO = {
  "30 seconds": 30_000,
  "5 minutes": 5 * MINUTE,
  "5 hours": 5 * HOUR,
  "1 day": DAY,
  "3 days": 3 * DAY,
  "in 2 hours": -2 * HOUR,
} as const
type Ago = keyof typeof AGO

const LOCALES = ["en-US", "en-GB", "de-DE", "fr-FR", "ja-JP"] as const

const RELEASES = [
  { name: "Release 42", createdAt: "2026-12-15T14:12:00Z" },
  { name: "Release 41", createdAt: "2026-12-15T09:30:00Z" },
  { name: "Release 40", createdAt: "2026-12-12T16:05:00Z" },
] as const

const iso = (time: number) => new Date(time).toISOString()

export const timestampDoc = defineComponent({
  slug: "timestamp",
  name: "Timestamp",
  description: "A date and time in the reader's locale, absolute (\"Dec 15, 2026, 9:41 AM\"), relative (\"5 hours ago\") or as an age (\"5h\").",
  category: "Data display",
  tags: ["time", "date", "relative time", "time ago", "age", "datetime", "locale", "intl"],
  importPath: "@ctrl-k/lapis",
  subpath: "timestamp",
  imports: ["Timestamp", "TimestampProvider"],
  usage: [
    "Use Timestamp instead of a hand-written `<time>`: it renders `<time dateTime>` with an ISO 8601 value and localised text.",
    "`format=\"absolute\"` (default) takes `Intl.DateTimeFormat` options in `options`; the default is `{ dateStyle: \"medium\", timeStyle: \"short\" }`.",
    "`format=\"relative\"` says \"5 hours ago\" or \"in 2 days\" with `Intl.RelativeTimeFormat`. `numeric=\"always\"` says \"1 day ago\" instead of \"yesterday\".",
    "`format=\"age\"` says how old something is in the largest of days, hours and minutes: \"3d\", \"5h\", \"12m\", and \"0m\" under a minute. Use it in dense tables under a header such as \"Age\".",
    "Relative times and ages re-render when their text changes, not on an interval: one timer per `TimestampProvider` wakes at the next change of any timestamp inside. Absolute times never tick.",
    "Pass `now` (on the Timestamp or the provider) to freeze the time in tests, screenshots and stories. Nothing ticks then.",
    "Server rendering: wrap the app in `TimestampProvider initialNow={requestTime}` with the server's time, and send the same value to the client. Timestamps render with it on the server and while hydrating, so the HTML matches, then follow the clock. Set `locale` too, since the server's default locale is not the reader's. Absolute timestamps also need `options.timeZone` set to the same zone on both sides: a server in UTC and a browser in Toronto print different times from the same instant, even with the same `initialNow` and `locale`.",
    "For the exact date of a relative time, compose a Tooltip whose trigger renders the Timestamp, and give screen readers the absolute date as text too.",
  ],
  anatomy: [
    { name: "Timestamp", description: "A `<time>` element. Takes `date` (Date, ISO string or epoch ms), `format`, `now`, `locale`, `options`, `numeric` and `unitDisplay`, plus any `<time>` attribute." },
    { name: "TimestampProvider", description: "Shares one clock with the Timestamps inside, and optionally a fixed `now`, an `initialNow` for hydration and a `locale`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Timestamp",
      description: "One time in each format. The demo fixes `now` so it never drifts.",
      controls: [
        control.select("format", "Format", ["absolute", "relative", "age"] as const, "relative", {
          description: "`absolute` never updates; `relative` and `age` update when their text changes.",
          propType: "\"absolute\" | \"relative\" | \"age\"",
        }),
        control.select("ago", "Time", Object.keys(AGO) as Ago[], "5 hours", {
          description: "Not a prop: how long before `now` the `date` is.",
          propType: "—",
        }),
        control.select("locale", "Locale", LOCALES, "en-US", {
          description: "Any BCP 47 tag. Defaults to the provider's, then the runtime's.",
          propType: "Intl.LocalesArgument",
        }),
      ],
      render: (p) => (
        <p className="text-sm">
          Deployed <Timestamp date={iso(now - AGO[p.ago])} format={p.format} now={NOW} locale={p.locale} lang={p.locale === "en-US" ? undefined : p.locale} />
        </p>
      ),
      code: (p) =>
        jsx("p", { className: "text-sm" }, [
          "Deployed",
          jsx("Timestamp", {
            date: iso(now - AGO[p.ago]),
            format: nd(p.format, "absolute"),
            now: NOW,
            locale: p.locale,
            lang: nd<string>(p.locale, "en-US"),
          }),
        ]),
    }),
    defineScenario({
      id: "absolute-options",
      name: "Absolute options",
      description: "`options` takes any `Intl.DateTimeFormat` options, such as a long date or a time zone.",
      controls: [
        control.select("style", "Date style", ["full", "long", "medium", "short"] as const, "long", {
          description: "`options.dateStyle`.",
          propType: "Intl.DateTimeFormatOptions",
        }),
        control.boolean("time", "With time", true, {
          description: "Adds `timeStyle: \"short\"`.",
          propType: "—",
        }),
        control.select("timeZone", "Time zone", ["UTC", "America/New_York", "Europe/Berlin", "Asia/Tokyo"] as const, "UTC", {
          description: "`options.timeZone`. Without it the reader's zone is used.",
          propType: "string",
        }),
      ],
      render: (p) => (
        <p className="text-sm">
          <Timestamp
            date="2026-12-15T09:41:00Z"
            locale="en-US"
            options={{ dateStyle: p.style, timeStyle: p.time ? "short" : undefined, timeZone: p.timeZone }}
          />
        </p>
      ),
      code: (p) =>
        jsx("p", { className: "text-sm" }, jsx("Timestamp", {
          date: "2026-12-15T09:41:00Z",
          locale: "en-US",
          options: expr(
            p.time
              ? `{ dateStyle: "${p.style}", timeStyle: "short", timeZone: "${p.timeZone}" }`
              : `{ dateStyle: "${p.style}", timeZone: "${p.timeZone}" }`
          ),
        })),
    }),
    defineScenario({
      id: "table",
      name: "Ages in a table",
      description: "A short age per row under an \"Age\" header, with one provider for the page. Here the provider fixes `now`.",
      controls: [
        control.select("format", "Format", ["age", "relative"] as const, "age", {
          description: "Format of the Age column.",
          propType: "\"relative\" | \"age\"",
        }),
      ],
      render: (p) => (
        <TimestampProvider now={NOW} locale="en-US">
          <table className="w-72 text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th scope="col" className="py-1 font-medium">Release</th>
                <th scope="col" className="py-1 text-right font-medium">Age</th>
              </tr>
            </thead>
            <tbody>
              {RELEASES.map((release) => (
                <tr key={release.name} className="border-t">
                  <td className="py-1.5">{release.name}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    <Timestamp date={release.createdAt} format={p.format} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TimestampProvider>
      ),
      code: (p) =>
        jsx("TimestampProvider", { now: NOW, locale: "en-US" }, [
          jsx("table", { className: "w-72 text-sm" }, [
            "<thead>…</thead>",
            jsx("tbody", {}, [
              "{releases.map((release) => (",
              `  <tr key={release.name} className="border-t">`,
              `    <td className="py-1.5">{release.name}</td>`,
              `    <td className="py-1.5 text-right tabular-nums">`,
              `      <Timestamp date={release.createdAt} format="${p.format}" />`,
              "    </td>",
              "  </tr>",
              "))}",
            ]),
          ]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [],
    aria: [
      "Renders a `<time>` element with `dateTime` set to the ISO 8601 instant, so the value is machine readable whatever the text says.",
      "Relative and age text updates in place without a live region: screen readers read the current text when they reach it, and are not interrupted every minute.",
      "`age` text is short (\"5h\"). Screen readers read it as written, so keep it under a column header or a label (\"Age\") that says what it measures, or use `unitDisplay=\"long\"`.",
    ],
    notes: [
      "WCAG 1.3.1 Info and Relationships: `dateTime` carries the exact instant. If the exact date matters to the reader, show it too (a tooltip on focus and hover, plus text for screen readers).",
      "WCAG 3.1.2 Language of Parts: set `lang` on the Timestamp when its `locale` differs from the page's language.",
      "WCAG 2.2.2 Pause, Stop, Hide: text changes at most once per unit (once a second only in the first minute of a relative time) and does not move or blink.",
    ],
  },
})
