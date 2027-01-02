import type { CodeTheme } from "@ctrl-k/lapis-react/components/code"

/** A theme as an app would write it, for the Code docs. It has to pass the contrast specs like everything else. */
export const PAPER = {
  light: {
    style: {
      background: "#fbf7ef",
      foreground: "#2b2622",
      syntax: {
        comment: { color: "#6d6257", font_style: "italic" },
        punctuation: "#5f564d",
        operator: "#5f564d",
        keyword: { color: "#a0323c", font_weight: 700 },
        string: "#3d6b22",
        function: "#2a5ea8",
        type: "#7a3e9d",
        number: "#955200",
        property: "#0f6b6b",
      },
    },
  },
  dark: {
    style: {
      background: "#1f1b18",
      foreground: "#eee6da",
      syntax: {
        comment: { color: "#a59888", font_style: "italic" },
        punctuation: "#b8ac9d",
        operator: "#b8ac9d",
        keyword: { color: "#ff9a92", font_weight: 700 },
        string: "#a9d07f",
        function: "#8fbcff",
        type: "#d8a9f5",
        number: "#f0b35e",
        property: "#74cfc6",
      },
    },
  },
} satisfies CodeTheme
