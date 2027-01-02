import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  Markdown,
  completePartialMarkdown,
  type MarkdownCodeProps,
} from "@ctrl-k/lapis-react/components/markdown";
import { expectNoAxeViolations } from "./axe";
import { removeClipboard, stubClipboard } from "./clipboard";

const SAMPLE = `# Release notes

## What changed

Some **bold** text, \`inline code\` and a [docs link](https://example.com/docs).

- First
- Second

1. One
2. Two

> A quote.

| Plan | Seats |
| ---- | ----: |
| Team | 10 |

\`\`\`ts
const answer = 42
\`\`\`

- [x] Done task
- [ ] Open task

---

A footnote[^1].

[^1]: The note.
`;

describe("Markdown", () => {
  it("renders headings, lists, quote, table, code, task list and rule with roles", () => {
    const { container } = render(<Markdown>{SAMPLE}</Markdown>);
    expect(screen.getByRole("heading", { level: 1, name: "Release notes" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "What changed" })).toBeInTheDocument();
    expect(screen.getAllByRole("list").length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector("blockquote")).toHaveTextContent("A quote.");

    const table = screen.getByRole("table");
    expect(table).toHaveAttribute("data-slot", "table");
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Plan", "Seats"]);
    expect(within(table).getByRole("cell", { name: "10" })).toBeInTheDocument();

    const block = container.querySelector("[data-slot=code]")!;
    expect(block).toHaveAttribute("data-lang", "ts");
    expect(block.querySelector("pre code")).toHaveTextContent("const answer = 42");
    expect(within(block as HTMLElement).getAllByRole("button", { name: "Copy code" })).toHaveLength(2);
    // In the bar on a phone, beside the code on a wider screen. CSS shows one of them.
    const bar = block!.querySelector("[data-slot=code-bar]")!;
    expect(bar).toHaveClass("sm:hidden");
    expect(block!.querySelector("[data-slot=code-actions]")).toHaveClass("max-sm:hidden");
    expect(bar.nextElementSibling).toHaveAttribute("data-slot", "code-body");
    expect(screen.getByText("inline code").tagName).toBe("CODE");

    const done = screen.getByRole("checkbox", { name: "Done task" });
    expect(done).toHaveAttribute("aria-checked", "true");
    expect(done).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("checkbox", { name: "Open task" })).toHaveAttribute("aria-checked", "false");

    expect(screen.getByRole("separator")).toHaveAttribute("data-slot", "separator");
    expect(container.querySelector("section[data-footnotes]")).toHaveTextContent("The note.");
  });

  it("says whether the code was copied", async () => {
    render(<Markdown>{"```sh\npnpm install\n```"}</Markdown>);
    const button = screen.getAllByRole("button", { name: "Copy code" })[0]!;
    const press = () => act(async () => void fireEvent.click(button));
    removeClipboard();
    await press();
    expect(screen.getAllByRole("status")[0]).toHaveTextContent(/^Couldn't copy$/);
    const writeText = stubClipboard();
    await press();
    expect(writeText).toHaveBeenCalledExactlyOnceWith("pnpm install");
    expect(screen.getAllByRole("status")[0]).toHaveTextContent(/^Copied$/);
    expect(button).toHaveAccessibleName("Copy code");
  });

  it("marks external links rel=noreferrer and applies linkTarget only to them", () => {
    render(<Markdown linkTarget="_blank">{"[ext](https://example.com) and [local](/guides) and [mail](mailto:a@b.co)"}</Markdown>);
    const ext = screen.getByRole("link", { name: "ext" });
    expect(ext).toHaveAttribute("rel", "noreferrer");
    expect(ext).toHaveAttribute("target", "_blank");
    const local = screen.getByRole("link", { name: "local" });
    expect(local).toHaveAttribute("href", "/guides");
    expect(local).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "mail" })).toHaveAttribute("href", "mailto:a@b.co");
  });

  it("neutralises javascript: and data: URLs and skips raw HTML", () => {
    const { container } = render(
      <Markdown>
        {"[click](javascript:alert(1)) [x](JaVaScRiPt:alert(1)) ![pic](data:image/png;base64,AAAA)\n\n<script>alert(1)</script><b>raw</b>"}
      </Markdown>
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.innerHTML).not.toMatch(/javascript:/i);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-slot=markdown-image-placeholder]")).toHaveTextContent("pic");
    expect(container.querySelector("script, b")).toBeNull();
    expect(screen.getByText("click")).toBeInTheDocument();
  });

  it("renders images with their alt text", () => {
    render(<Markdown>{"![Usage chart](/chart.png)"}</Markdown>);
    expect(screen.getByRole("img", { name: "Usage chart" })).toHaveAttribute("src", "/chart.png");
  });

  it("tolerates partial input while streaming", () => {
    const partial = "Here is code:\n\n```tsx\nconst x = <Button>";
    const { container, rerender } = render(<Markdown streaming>{partial}</Markdown>);
    expect(container.querySelector("[data-slot=markdown]")).toHaveAttribute("data-streaming", "true");
    expect(container.querySelector("pre code")).toHaveTextContent("const x = <Button>");
    rerender(<Markdown streaming>{"Use `npm i"}</Markdown>);
    expect(screen.getByText("npm i").tagName).toBe("CODE");
    rerender(<Markdown streaming>{"This is **impor"}</Markdown>);
    expect(screen.getByText("impor").tagName).toBe("STRONG");
    rerender(<Markdown streaming>{"See [the docs](https://exa"}</Markdown>);
    expect(screen.queryByRole("link")).toBeNull();
    expect(container).toHaveTextContent("See the docs");
  });

  it("highlights fenced code, and keeps it highlighted while it streams", async () => {
    const { container, rerender } = render(<Markdown streaming>{"```ts\nconst a = 1"}</Markdown>);
    const keywords = () => [...container.querySelectorAll(".text-syntax-keyword")].map((el) => el.textContent?.trim());
    await waitFor(() => expect(keywords()).toEqual(["const"]), { timeout: 5_000 });
    const block = container.querySelector("[data-slot=code]");
    rerender(<Markdown streaming>{"```ts\nconst a = 1\nreturn"}</Markdown>);
    expect(keywords()).toEqual(["const", "return"]);
    expect(container.querySelector("[data-slot=code]")).toBe(block);
  });

  it("completePartialMarkdown closes fences and drops dangling openers", () => {
    expect(completePartialMarkdown("```js\nfoo")).toBe("```js\nfoo\n```");
    expect(completePartialMarkdown("```js\nfoo\n```\ndone")).toBe("```js\nfoo\n```\ndone");
    expect(completePartialMarkdown("text **")).toBe("text ");
    expect(completePartialMarkdown("a `b` c")).toBe("a `b` c");
  });

  it("delegates code blocks to components.code", () => {
    const Custom = ({ code, language, streaming }: MarkdownCodeProps) => (
      <div data-testid="custom">{`${language}|${streaming}|${code}`}</div>
    );
    render(<Markdown components={{ code: Custom }}>{"```css\na { }\n```\n\nand `inline`"}</Markdown>);
    expect(screen.getByTestId("custom")).toHaveTextContent("css|false|a { }");
    expect(screen.getByText("inline").tagName).toBe("CODE");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Markdown>{SAMPLE}</Markdown>);
    await expectNoAxeViolations(container);
  });
});
