import { CheckIcon } from "lucide-react"

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@ctrl-k/lapis-react/components/avatar"

import { control, defineComponent, defineScenario, jsx, nd } from "../define"

const SIZES = ["sm", "default", "lg"] as const

const size = control.select("size", "Size", SIZES, "default", {
  description: "Diameter: `sm` 24px, `default` 32px, `lg` 40px. Set on `Avatar`.",
})

const PEOPLE = [
  { initials: "AL", name: "Ada Lovelace" },
  { initials: "GH", name: "Grace Hopper" },
  { initials: "AT", name: "Alan Turing" },
  { initials: "KJ", name: "Katherine Johnson" },
  { initials: "LT", name: "Linus Torvalds" },
] as const

export const avatarDoc = defineComponent({
  slug: "avatar",
  name: "Avatar",
  description: "A small round image or initials that represent a person or entity.",
  category: "Data display",
  tags: ["user", "profile", "picture", "initials", "image", "presence", "group", "stack"],
  importPath: "@ctrl-k/lapis-react/components/avatar",
  imports: ["Avatar", "AvatarImage", "AvatarFallback", "AvatarBadge", "AvatarGroup", "AvatarGroupCount"],
  usage: [
    "Always include an `AvatarFallback`. It shows while the image loads and whenever it fails or is missing.",
    "Use one or two initials in the fallback. For unknown users, use a generic icon or a neutral placeholder rather than an empty circle.",
    "Pick the size from the `size` prop (`sm`, `default`, `lg`) rather than size classes, so the badge, fallback text and group count scale with it.",
    "Use `AvatarBadge` for presence or verification. It's a small dot, so put the status in text too (e.g. visually hidden \"Online\").",
    "Stack people with `AvatarGroup` and end long lists with `AvatarGroupCount` (\"+3\"). Show 3–5 avatars before collapsing.",
    "When the person's name is shown next to the avatar, the avatar is decorative: give the image `alt=\"\"`.",
  ],
  anatomy: [
    { name: "Avatar", description: "Root `<span>`. Clips its content to a circle and takes `size`." },
    { name: "AvatarImage", description: "The `<img>`. Rendered only once it has loaded successfully." },
    { name: "AvatarFallback", description: "Initials or an icon, shown until the image loads or if it fails." },
    { name: "AvatarBadge (optional)", description: "Status dot in the bottom-right corner. Can hold a small icon (hidden at `sm`)." },
    { name: "AvatarGroup", description: "Overlapping stack of avatars with a ring in the background colour." },
    { name: "AvatarGroupCount", description: "Final circle in a group showing how many people are hidden." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Avatar",
      description: "Initials fallback without an image.",
      controls: [
        size,
        control.text("fallback", "Fallback", "AL", {
          description: "Content of `AvatarFallback`: one or two initials.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Avatar size={p.size}>
          <AvatarFallback>{p.fallback}</AvatarFallback>
        </Avatar>
      ),
      code: (p) =>
        jsx("Avatar", { size: nd(p.size, "default") }, jsx("AvatarFallback", {}, p.fallback)),
    }),
    defineScenario({
      id: "with-image",
      name: "With image",
      description: "A profile picture with initials as fallback. Break the URL to see the fallback.",
      controls: [
        size,
        control.text("src", "src", "https://github.com/shadcn.png", {
          description: "Image URL on `AvatarImage`. If it fails to load, the fallback stays visible.",
          propType: "string",
        }),
        control.text("alt", "alt", "@shadcn", {
          description: "Alternative text on `AvatarImage`. Use `\"\"` when the name is shown next to the avatar.",
          propType: "string",
        }),
        control.text("fallback", "Fallback", "CN", {
          description: "Content of `AvatarFallback`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Avatar key={p.src} size={p.size}>
          <AvatarImage src={p.src} alt={p.alt} />
          <AvatarFallback>{p.fallback}</AvatarFallback>
        </Avatar>
      ),
      code: (p) =>
        jsx("Avatar", { size: nd(p.size, "default") }, [
          `<AvatarImage src=${JSON.stringify(p.src)} alt=${JSON.stringify(p.alt)} />`,
          jsx("AvatarFallback", {}, p.fallback),
        ]),
    }),
    defineScenario({
      id: "with-badge",
      name: "With badge",
      description: "A status dot, optionally with an icon, plus a text alternative.",
      controls: [
        size,
        control.boolean("badgeIcon", "Badge icon", false, {
          description: "Not a prop: puts a check icon in the badge. Icons are hidden at `size=\"sm\"`.",
          propType: "—",
        }),
        control.text("status", "Status text", "Online", {
          description: "Not a prop: visually hidden text inside the badge so the status isn't conveyed by the dot alone.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <Avatar size={p.size}>
          <AvatarFallback>AL</AvatarFallback>
          <AvatarBadge>
            {p.badgeIcon && <CheckIcon />}
            <span className="sr-only">{p.status}</span>
          </AvatarBadge>
        </Avatar>
      ),
      code: (p) =>
        jsx("Avatar", { size: nd(p.size, "default") }, [
          "<AvatarFallback>AL</AvatarFallback>",
          jsx("AvatarBadge", {}, [
            p.badgeIcon ? "<CheckIcon />" : null,
            `<span className="sr-only">${p.status}</span>`,
          ]),
        ]),
    }),
    defineScenario({
      id: "group",
      name: "Group",
      description: "Overlapping avatars with a count of hidden people.",
      controls: [
        size,
        control.range("visible", "Visible avatars", 3, {
          min: 2,
          max: 5,
          description: "Not a prop: number of avatars rendered before the count.",
          propType: "—",
        }),
        control.number("more", "Hidden count", 4, {
          min: 0,
          max: 99,
          description: "Not a prop: number shown in `AvatarGroupCount`. 0 hides the count.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <AvatarGroup>
          {PEOPLE.slice(0, p.visible).map((person) => (
            <Avatar key={person.initials} size={p.size}>
              <AvatarFallback title={person.name}>{person.initials}</AvatarFallback>
            </Avatar>
          ))}
          {p.more > 0 && (
            <AvatarGroupCount>
              <span aria-hidden="true">+{p.more}</span>
              <span className="sr-only">and {p.more} more</span>
            </AvatarGroupCount>
          )}
        </AvatarGroup>
      ),
      code: (p) =>
        jsx("AvatarGroup", {}, [
          ...PEOPLE.slice(0, p.visible).map((person) =>
            jsx(
              "Avatar",
              { size: nd(p.size, "default") },
              jsx("AvatarFallback", { title: person.name }, person.initials)
            )
          ),
          p.more > 0
            ? jsx("AvatarGroupCount", {}, [
                `<span aria-hidden="true">+${p.more}</span>`,
                `<span className="sr-only">and ${p.more} more</span>`,
              ])
            : null,
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "—", action: "Avatar is not interactive. If it opens a profile or menu, wrap it in a Button or link that receives focus." },
    ],
    aria: [
      "Avatar renders a plain `<span>` with no role. `AvatarImage` is an `<img>` and needs `alt`: the person's name, or `alt=\"\"` when the name is already shown next to it.",
      "`AvatarFallback` text (initials) is read by screen readers. When it stands alone, add the full name with `title` and visually hidden text, or label the surrounding link/button.",
      "`AvatarBadge` is a visual dot; include visually hidden text (e.g. \"Online\") inside it so the status is announced.",
      "`AvatarGroupCount` shows \"+4\", read as \"plus 4\". Hide the symbol with `aria-hidden` and add visually hidden text like \"and 4 more\".",
    ],
    notes: [
      "WCAG 1.1.1 Non-text Content: meaningful avatars need alt text naming the person; decorative ones (name adjacent) take `alt=\"\"` so the name isn't read twice.",
      "WCAG 1.4.1 Use of Color: a coloured presence dot alone doesn't convey status. Pair it with text, either visible or visually hidden.",
      "WCAG 1.4.11 Non-text Contrast: the fallback circle uses `--muted` with a 1px `--border` outline so it stays visible on matching backgrounds.",
      "WCAG 2.5.8 Target Size (Minimum): when avatars are clickable, the `sm` size (24px) is the bare minimum; use `default` or `lg` with spacing for touch targets.",
      "WCAG 1.3.1 Info and Relationships: in a group, wrap the stack in a list or give it a label (e.g. \"Project members\") when the set of people matters.",
    ],
  },
})
