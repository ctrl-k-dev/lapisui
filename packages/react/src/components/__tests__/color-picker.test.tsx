import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { ColorPicker, type ColorValue } from "@ctrl-k/lapis-react/components/color-picker";
import { lapisColor, PALETTE, SHADES, toHex } from "@ctrl-k/lapis-react/lib/color";
import { FieldLabel, FieldSet } from "@ctrl-k/lapis-react/components/field";

/** Counts the palette cells that React is asked for, to see what renders. */
const rendered = vi.hoisted(() => ({ cells: 0 }));
vi.mock("react/jsx-dev-runtime", async (original) => {
  const runtime = await original<{ jsxDEV: (...args: unknown[]) => unknown }>();
  return {
    ...runtime,
    jsxDEV: (...args: unknown[]) => {
      if ((args[1] as { role?: string } | null)?.role === "gridcell") rendered.cells++;
      return runtime.jsxDEV(...args);
    },
  };
});

type Props = ComponentProps<typeof ColorPicker>;

const field = (props: Props = {}) => (
  <>
    <FieldLabel htmlFor="color">Brand color</FieldLabel>
    <ColorPicker id="color" {...props} />
  </>
);

/** Renders it under a label, opens it, and shows `tab`. */
async function open(props: Props = {}, tab?: string) {
  const user = userEvent.setup();
  const view = render(field(props));
  await user.click(screen.getByRole("button", { name: /^Brand color/ }));
  const dialog = await screen.findByRole("dialog");
  if (tab) await user.click(within(dialog).getByRole("tab", { name: tab }));
  return { user, dialog, ...view };
}

/** By token name, as "Blue 600": the names people hear aren't unique. */
const cell = (token: string) => {
  const [hue, shade] = token.split(" ");
  const hex = PALETTE.find((column) => column.hue === hue)!.colors[SHADES.findIndex((s) => s === Number(shade))]!.hex;
  return screen.getByRole("gridcell", { name: `${lapisColor(hex)!.name}, ${hex}` });
};
const codeInput = () => screen.getByRole("textbox", { name: "Color code" }) as HTMLInputElement;
// Base UI hides a slider thumb until it is measured, which jsdom never does.
const slider = (name: string) =>
  screen.getAllByRole("slider", { hidden: true }).find((input) => {
    if (input.parentElement!.style.visibility) input.parentElement!.style.visibility = "visible";
    return input.matches(`[aria-label="${name}"]`) || document.getElementById(input.getAttribute("aria-labelledby") ?? "")?.textContent === name;
  })!;
const number = (name: string) => screen.getByRole("spinbutton", { name });

/** The first argument of every call. */
const values = (callback: Mock) => callback.mock.calls.map(([value]) => value as string);

const mockEyeDropper = (open: () => Promise<{ sRGBHex: string }>) => {
  window.EyeDropper = class {
    open = open;
  };
};

afterEach(() => {
  delete window.EyeDropper;
  vi.restoreAllMocks();
});

describe("ColorPicker", () => {
  describe("field", () => {
    it("is a button named by its label and the color, which opens a dialog named by the label", async () => {
      const { user, dialog } = await open({ defaultValue: "#205cfc" });
      const trigger = screen.getByRole("button", { name: "Brand color Blue, #205cfc" });
      expect(trigger).toHaveAttribute("id", "color");
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
      expect(dialog).toHaveAccessibleName("Brand color");
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(trigger).toHaveFocus();
    });

    it("shows the hex outside the palette, the opacity of a palette color, and a placeholder", () => {
      const { rerender } = render(field({ value: "#123456" }));
      const named = (name: string) => expect(screen.getByRole("button")).toHaveAccessibleName(name);
      named("Brand color #123456");
      rerender(field({ value: "#205cfc80", alpha: true }));
      named("Brand color Blue, #205cfc, 50% opacity");
      rerender(field({ value: "" }));
      named("Brand color Choose a color");
    });

    it("takes aria-label and aria-labelledby", () => {
      const { rerender } = render(<ColorPicker aria-label="Accent" defaultValue="#205cfc" />);
      expect(screen.getByRole("button")).toHaveAccessibleName("Accent Blue, #205cfc");
      rerender(
        <>
          <span id="own">Own</span>
          <ColorPicker aria-labelledby="own" defaultValue="#205cfc" />
        </>,
      );
      expect(screen.getByRole("button")).toHaveAccessibleName("Own Blue, #205cfc");
    });

    it("puts id, description and invalid state on the button", () => {
      const props = { "aria-describedby": "help", "aria-invalid": true } as const;
      render(field({ ...props, codeInput: true }));
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("id", "color");
      expect(button).toHaveAttribute("aria-describedby", "help");
      expect(button).toHaveAttribute("aria-invalid", "true");
    });

    it("renders on the server", () => {
      expect(renderToString(field({ defaultValue: "#205cfc", codeInput: true, eyeDropper: true }))).toContain("#205cfc");
    });
  });

  describe("palette", () => {
    it("is a grid with one tab stop, on the selected color", async () => {
      await open({ defaultValue: "#205cfc" });
      expect(screen.getByRole("grid", { name: "Palette" })).toBeInTheDocument();
      expect(screen.getAllByRole("row")).toHaveLength(11);
      const cells = screen.getAllByRole("gridcell");
      expect(cells).toHaveLength(99);
      expect(cells.filter((el) => el.tabIndex === 0)).toEqual([cell("Blue 600")]);
      expect(cells.filter((el) => el.getAttribute("aria-selected") === "true")).toEqual([cell("Blue 600")]);
    });

    it("starts on the first color when none is selected", async () => {
      await open();
      expect(screen.getAllByRole("gridcell").filter((el) => el.tabIndex === 0)).toEqual([cell("Neutral 50")]);
    });

    it("moves focus with the keyboard, and picks only with Enter or Space", async () => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();
      const { user } = await open({ codeInput: true, onValueChange, onValueCommitted });
      cell("Neutral 50").focus();
      const press = async (keys: string, name: string) => {
        await user.keyboard(keys);
        expect(cell(name), keys).toHaveFocus();
        expect(cell(name)).toHaveAttribute("tabindex", "0");
      };
      await press("{ArrowLeft}", "Neutral 50");
      await press("{ArrowUp}", "Neutral 50");
      await press("{ArrowRight}", "Red 50");
      await press("{ArrowDown}", "Red 100");
      await press("{End}", "Pink 100");
      await press("{ArrowRight}", "Pink 100");
      await press("{Home}", "Neutral 100");
      await press("{Control>}{End}{/Control}", "Pink 950");
      await press("{ArrowDown}", "Pink 950");
      await press("{Control>}{Home}{/Control}", "Neutral 50");
      expect(onValueChange).not.toHaveBeenCalled();
      await press("{ArrowRight}{Enter}", "Red 50");
      expect(values(onValueChange)).toEqual(["#fef2f2"]);
      await press("{ArrowRight} ", "Orange 50");
      expect(values(onValueCommitted)).toEqual(["#fef2f2", "#fff7ed"]);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("follows the direction of the page", async () => {
      const { user } = await open();
      screen.getByRole("grid").style.direction = "rtl";
      cell("Neutral 50").focus();
      await user.keyboard("{ArrowLeft}");
      expect(cell("Red 50")).toHaveFocus();
      await user.keyboard("{ArrowRight}{ArrowRight}");
      expect(cell("Neutral 50")).toHaveFocus();
    });

    it("keeps the opacity", async () => {
      const onValueChange = vi.fn();
      const { user } = await open({ alpha: true, defaultValue: "#205cfc80", onValueChange });
      await user.click(cell("Red 500"));
      expect(onValueChange).toHaveBeenCalledWith("#fb2c3680", expect.anything());
    });
  });

  describe("closing on a pick", () => {
    it.each(["#205cfc", ""])("closes a palette-only picker and returns focus to the button, from %j", async (defaultValue) => {
      const onValueCommitted = vi.fn();
      const { user } = await open({ defaultValue, onValueCommitted });
      act(() => cell("Blue 600").focus());
      await user.keyboard("{Enter}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole("button", { name: /^Brand color/ })).toHaveFocus());
      expect(onValueCommitted).toHaveBeenCalledTimes(defaultValue ? 0 : 1);
    });

    it.each(["codeInput", "eyeDropper", "spectrum", "sliders", "alpha"] as const)("stays open with %s", async (feature) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const { user, dialog } = await open({ [feature]: true });
      await user.click(cell("Blue 600"));
      expect(dialog).toBeInTheDocument();
      expect(dialog).not.toHaveAttribute("data-closed");
      expect(cell("Blue 600")).toHaveAttribute("aria-selected", "true");
    });
  });

  describe("tabs", () => {
    it("reopens on the last one used", async () => {
      const { user, dialog } = await open({ spectrum: true, sliders: true }, "Sliders");
      expect(within(dialog).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Palette", "Spectrum", "Sliders"]);
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await user.click(screen.getByRole("button"));
      expect(await screen.findByRole("tab", { name: "Sliders" })).toHaveAttribute("aria-selected", "true");
    });
  });

  describe("spectrum", () => {
    it("has one tab stop and two axes, each with both values", async () => {
      const onValueCommitted = vi.fn();
      const { user } = await open({ spectrum: true, defaultValue: "#804040", onValueCommitted }, "Spectrum");
      const s = slider("Saturation");
      const v = slider("Brightness");
      expect([s.tabIndex, v.tabIndex]).toEqual([0, -1]);
      const at = (text: string, focused: HTMLElement) => {
        expect(s).toHaveAttribute("aria-valuetext", text);
        expect(v).toHaveAttribute("aria-valuetext", text);
        expect(focused).toHaveFocus();
        expect(focused).toHaveAttribute("tabindex", "0");
      };
      s.focus();
      at("Saturation 50%, brightness 50%", s);
      await user.keyboard("{ArrowRight}");
      at("Saturation 51%, brightness 50%", s);
      await user.keyboard("{ArrowUp}");
      at("Saturation 51%, brightness 51%", v);
      await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
      at("Saturation 51%, brightness 41%", v);
      await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
      at("Saturation 41%, brightness 41%", s);
      await user.keyboard("{PageUp}");
      at("Saturation 41%, brightness 51%", v);
      await user.keyboard("{PageDown}");
      at("Saturation 41%, brightness 41%", v);
      await user.keyboard("{End}");
      at("Saturation 100%, brightness 41%", s);
      await user.keyboard("{Home}");
      at("Saturation 0%, brightness 41%", s);
      expect(onValueCommitted).toHaveBeenCalledTimes(8);
    });

    it("changes during a drag and commits once at its end", async () => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();
      await open({ spectrum: true, defaultValue: "#ff0000", onValueChange, onValueCommitted }, "Spectrum");
      const area = document.querySelector<HTMLElement>("[data-slot=color-picker-area]")!;
      area.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
      fireEvent.pointerDown(area, { button: 0, clientX: 100, clientY: 50 });
      fireEvent.pointerMove(area, { clientX: 100, clientY: 0 });
      fireEvent.pointerMove(area, { clientX: 500, clientY: 25 });
      expect(values(onValueChange)).toEqual(["#804040", "#ff8080", "#bf0000"]);
      expect(onValueCommitted).not.toHaveBeenCalled();
      fireEvent.pointerUp(area);
      fireEvent.lostPointerCapture(area);
      fireEvent.pointerMove(area, { clientX: 0, clientY: 0 });
      expect(values(onValueCommitted)).toEqual(["#bf0000"]);
      expect(onValueChange).toHaveBeenCalledTimes(3);
    });

    it("commits a drag that Escape ends", async () => {
      const onValueCommitted = vi.fn();
      const { user } = await open({ spectrum: true, defaultValue: "#ff0000", onValueCommitted }, "Spectrum");
      const area = document.querySelector<HTMLElement>("[data-slot=color-picker-area]")!;
      area.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
      fireEvent.pointerDown(area, { button: 0, clientX: 100, clientY: 50 });
      await user.keyboard("{Escape}");
      expect(values(onValueCommitted)).toEqual(["#804040"]);
    });
  });

  describe("sliders", () => {
    it("have units, and number fields that clamp", async () => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();
      const { user } = await open({ sliders: true, defaultValue: "#ff0000", onValueChange, onValueCommitted }, "Sliders");
      expect(slider("Hue")).toHaveAttribute("aria-valuetext", "0 degrees");
      expect(slider("Saturation")).toHaveAttribute("aria-valuetext", "100%");
      expect(slider("Brightness")).toHaveAttribute("aria-valuetext", "100%");
      const hue = number("Hue, degrees");
      await user.clear(hue);
      expect(hue).toHaveValue(null);
      await user.type(hue, "120");
      expect(onValueChange).toHaveBeenLastCalledWith("#00ff00", expect.anything());
      expect(onValueCommitted).not.toHaveBeenCalled();
      await user.tab();
      expect(values(onValueCommitted)).toEqual(["#00ff00"]);
      await user.clear(hue);
      await user.type(hue, "999{Enter}");
      expect(hue).toHaveValue(360);
      await user.clear(hue);
      await user.tab();
      expect(hue).toHaveValue(360);
      await user.click(number("Brightness, percent"));
      await user.keyboard("{Shift>}{ArrowDown}{/Shift}{ArrowDown}{PageDown}{PageUp}");
      expect(number("Brightness, percent")).toHaveValue(89);
    });

    it("commits each key press", async () => {
      const onValueCommitted = vi.fn();
      const { user } = await open({ sliders: true, defaultValue: "#ff0000", onValueCommitted }, "Sliders");
      slider("Brightness").focus();
      await user.keyboard("{ArrowLeft}{ArrowLeft}");
      expect(values(onValueCommitted)).toEqual(["#fc0000", "#fa0000"]);
    });

    it("start at Blue 600 without a color, and emit nothing until used", async () => {
      const onValueChange = vi.fn();
      const { user } = await open({ sliders: true, onValueChange }, "Sliders");
      expect(number("Hue, degrees")).toHaveValue(224);
      expect(onValueChange).not.toHaveBeenCalled();
      number("Hue, degrees").focus();
      await user.keyboard("{ArrowUp}");
      expect(onValueChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("state", () => {
    function Controlled({ onValueChange, initial = "#204060", ...props }: Props & { initial?: string }) {
      const [value, setValue] = useState(initial);
      return (
        <>
          {field({
            ...props,
            value,
            onValueChange: (next, details) => {
              setValue(next);
              onValueChange?.(next, details);
            },
          })}
          <button onClick={() => setValue("#808080")}>Grey</button>
          <button onClick={() => setValue("#ff0000")}>Red</button>
        </>
      );
    }

    it("keeps the hue through grey, and hue and saturation through black", async () => {
      const user = userEvent.setup();
      render(<Controlled sliders />);
      await user.click(screen.getByRole("button", { name: /^Brand/ }));
      await user.click(screen.getByRole("tab", { name: "Sliders" }));
      const values = () => ["Hue, degrees", "Saturation, percent", "Brightness, percent"].map((name) => (number(name) as HTMLInputElement).valueAsNumber);
      expect(values()).toEqual([210, 67, 38]);
      slider("Saturation").focus();
      await user.keyboard("{Home}");
      expect(values()).toEqual([210, 0, 38]);
      await user.keyboard("{End}");
      slider("Brightness").focus();
      await user.keyboard("{Home}");
      expect(values()).toEqual([210, 100, 0]);
      expect(document.querySelector("[id=color]")).toHaveTextContent("#000000");
      await user.keyboard("{End}");
      expect(document.querySelector("[id=color]")).toHaveTextContent("#0080ff");
      fireEvent.click(screen.getByText("Grey"));
      expect(values()).toEqual([210, 0, 50]);
      fireEvent.click(screen.getByText("Red"));
      expect(values()).toEqual([0, 100, 100]);
    });

    it("shows a controlled value that doesn't change", async () => {
      const onValueChange = vi.fn();
      // With only the palette, a pick closes the popover and takes the cells with it.
      const { user } = await open({ value: "#205cfc", codeInput: true, onValueChange });
      await user.click(cell("Red 500"));
      expect(onValueChange).toHaveBeenCalledWith("#fb2c36", expect.anything());
      expect(cell("Blue 600")).toHaveAttribute("aria-selected", "true");
    });

    it("reads any hex form, and ignores the opacity without alpha", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { rerender } = render(field({ value: " 205CFC" }));
      expect(screen.getByRole("button")).toHaveAccessibleName("Brand color Blue, #205cfc");
      expect(warn).not.toHaveBeenCalled();
      rerender(field({ value: "#205cfc80" }));
      expect(screen.getByRole("button")).toHaveAccessibleName("Brand color Blue, #205cfc");
      expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("the opacity"));
      rerender(field({ value: "red" }));
      expect(screen.getByRole("button")).toHaveAccessibleName("Brand color Choose a color");
      expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("not a color"));
    });
  });

  describe("alpha", () => {
    it("gives eight digits below 100% and six at 100%", async () => {
      const onValueChange = vi.fn();
      const { user } = await open({ alpha: true, defaultValue: "#205cfc", onValueChange });
      expect(slider("Opacity")).toHaveAttribute("aria-valuetext", "100%");
      const opacity = number("Opacity, percent");
      await user.clear(opacity);
      await user.type(opacity, "50");
      expect(onValueChange).toHaveBeenLastCalledWith("#205cfc80", expect.anything());
      await user.clear(opacity);
      await user.type(opacity, "100");
      expect(onValueChange).toHaveBeenLastCalledWith("#205cfc", expect.anything());
    });

    it("has no opacity control when off", async () => {
      await open({ defaultValue: "#205cfc" });
      expect(screen.queryByRole("slider", { hidden: true })).not.toBeInTheDocument();
    });
  });

  describe("code input", () => {
    const setup = async (props: Props = {}) => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();
      const { user, ...view } = await open({ codeInput: true, defaultValue: "#205cfc", onValueChange, onValueCommitted, ...props });
      return { user, onValueChange, onValueCommitted, input: codeInput(), ...view };
    };

    it("applies six digits as typed, and commits on blur", async () => {
      const { user, input, onValueChange, onValueCommitted } = await setup();
      input.setSelectionRange(0, 7);
      await user.click(input);
      fireEvent.change(input, { target: { value: "" } });
      onValueChange.mockClear();
      await user.type(input, " FFF000");
      expect(values(onValueChange)).toEqual(["#fff000"]);
      expect(input).toHaveValue(" FFF000");
      expect(onValueCommitted).not.toHaveBeenCalled();
      await user.tab();
      expect(input).toHaveValue("#fff000");
      expect(values(onValueCommitted)).toEqual(["#fff000"]);
    });

    it("applies three digits only on Enter or blur", async () => {
      const { user, input, onValueChange, onValueCommitted } = await setup({ defaultValue: "" });
      await user.type(input, "#fa0");
      expect(onValueChange).not.toHaveBeenCalled();
      await user.keyboard("{Enter}");
      expect(values(onValueChange)).toEqual(["#ffaa00"]);
      expect(values(onValueCommitted)).toEqual(["#ffaa00"]);
      expect(input).toHaveValue("#ffaa00");
    });

    it("takes eight digits only with alpha", async () => {
      const { user, input, onValueChange } = await setup({ defaultValue: "" });
      await user.click(input);
      await user.paste("#205cfc80");
      await user.tab();
      expect(input).toBeInvalid();
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("takes eight digits with alpha", async () => {
      const { user, input, onValueChange } = await setup({ defaultValue: "", alpha: true });
      await user.click(input);
      await user.paste("#205CFC80");
      expect(values(onValueChange)).toEqual(["#205cfc80"]);
    });

    it("keeps an unfinished hex and says what is wrong", async () => {
      const { user, input, onValueChange } = await setup({ defaultValue: "" });
      await user.type(input, "#12");
      expect(input).not.toHaveAttribute("aria-invalid");
      await user.tab();
      expect(input).toHaveValue("#12");
      expect(input).toHaveAttribute("aria-invalid", "true");
      const message = screen.getByRole("alert");
      expect(message).toHaveTextContent("Enter a color code, like #205cfc");
      expect(input).toHaveAttribute("aria-describedby", message.id);
      expect(onValueChange).not.toHaveBeenCalled();
      await user.type(input, "3456");
      expect(input).not.toHaveAttribute("aria-invalid");
      expect(input).not.toHaveAttribute("aria-describedby");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("clears the error when a color is picked instead", async () => {
      const { user, input } = await setup();
      await user.type(input, "z");
      await user.tab();
      expect(input).toBeInvalid();
      await user.click(cell("Red 500"));
      expect(input).toHaveValue("#fb2c36");
      expect(input).toBeValid();
    });

    it("restores the last color on Escape, and closes the popover on the next one", async () => {
      const { user, input } = await setup();
      await user.type(input, "z");
      await user.keyboard("{Enter}");
      expect(input).toBeInvalid();
      await user.keyboard("{Escape}");
      expect(input).toHaveValue("#205cfc");
      expect(input).toBeValid();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("drops an unfinished hex when it closes", async () => {
      const { user, input } = await setup();
      await user.clear(input);
      await user.type(input, "#12");
      await user.click(document.body);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await user.click(screen.getByRole("button"));
      expect(await screen.findByRole("textbox")).toHaveValue("");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("clears to no color", async () => {
      const { user, input, onValueChange, onValueCommitted } = await setup();
      await user.clear(input);
      expect(values(onValueChange)).toEqual([""]);
      await user.tab();
      expect(values(onValueCommitted)).toEqual([""]);
      expect(input).toBeValid();
    });
  });

  describe("eyedropper", () => {
    const button = () => screen.queryByRole("button", { name: "Pick a color from the screen" });

    it("has no button where the browser can't", async () => {
      await open({ eyeDropper: true, codeInput: true });
      expect(button()).not.toBeInTheDocument();
    });

    it("picks, keeps the opacity, announces it and keeps focus", async () => {
      mockEyeDropper(async () => ({ sRGBHex: "#FB2C36" }));
      const onValueCommitted = vi.fn();
      const { user } = await open({ eyeDropper: true, codeInput: true, alpha: true, defaultValue: "#205cfc80", onValueCommitted });
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      await user.click(button()!);
      await waitFor(() => expect(values(onValueCommitted)).toEqual(["#fb2c3680"]));
      expect(screen.getByRole("status")).toHaveTextContent("Picked Red, #fb2c36");
      expect(button()).toHaveFocus();
    });

    it("is silent when cancelled", async () => {
      mockEyeDropper(() => Promise.reject(new DOMException("", "AbortError")));
      const onValueChange = vi.fn();
      const { user } = await open({ eyeDropper: true, codeInput: true, onValueChange });
      await user.click(button()!);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("has a button with text without a hex input", async () => {
      mockEyeDropper(async () => ({ sRGBHex: "#fb2c36" }));
      const onValueChange = vi.fn();
      const { user, dialog } = await open({ eyeDropper: true, spectrum: true, onValueChange });
      await user.click(within(dialog).getByRole("button", { name: "Pick from screen" }));
      await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith("#fb2c36", expect.anything()));
    });

    it("warns when it is the only way to a custom color", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { rerender } = render(field({ eyeDropper: true, sliders: true }));
      expect(warn).not.toHaveBeenCalled();
      rerender(field({ eyeDropper: true }));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("eyeDropper"));
    });
  });

  describe("showValue", () => {
    const shows = (props: Props, visible: string, name: string) => {
      const { unmount } = render(field({ defaultValue: "#1048e6", ...props }));
      const button = screen.getByRole("button");
      expect(button.querySelector("span.truncate")).toHaveTextContent(visible);
      expect(button).toHaveAccessibleName(`Brand color ${name}`);
      unmount();
    };

    it("shows a name, token or format, and says the rest", () => {
      shows({ showValue: "name" }, "Dark blue", "Dark blue, #1048e6");
      shows({ showValue: "token" }, "blue-700", "blue-700, Dark blue, #1048e6");
      shows({ showValue: "hex" }, "#1048e6", "#1048e6, Dark blue");
      shows({ showValue: "rgb" }, "rgb(16 72 230)", "rgb(16 72 230), Dark blue, #1048e6");
      shows({ showValue: "name", defaultValue: "" }, "Choose a color", "Choose a color");
    });

    it("falls back to the hex, and adds the opacity", () => {
      shows({ showValue: "name", defaultValue: "#123456" }, "#123456", "#123456");
      shows({ showValue: "token", defaultValue: "#123456" }, "#123456", "#123456");
      shows({ showValue: "name", alpha: true, defaultValue: "#1048e680" }, "Dark blue, 50%", "Dark blue, 50%, #1048e6");
    });

    it("takes a function, whose names the palette has too", async () => {
      const names: Record<string, string> = { "blue-700": "Midnight" };
      const showValue: Props["showValue"] = ({ token, hex }) => names[token ?? ""] ?? hex;
      shows({ showValue }, "Midnight", "Midnight, Dark blue, #1048e6");
      await open({ showValue });
      expect(screen.getByRole("gridcell", { name: "Midnight, Dark blue, #1048e6" })).toBeInTheDocument();
    });

    it("sets the format of the input, which takes any", async () => {
      const onValueChange = vi.fn();
      const { user } = await open({ showValue: "hsl", codeInput: true, defaultValue: "#00ff00", onValueChange });
      const input = codeInput();
      expect(input).toHaveValue("hsl(120 100% 50%)");
      await user.clear(input);
      await user.paste("rgb(255 0 0)");
      expect(onValueChange).toHaveBeenLastCalledWith("#ff0000", expect.anything());
      await user.tab();
      expect(input).toHaveValue("hsl(0 100% 50%)");
    });
  });

  describe("palette prop", () => {
    const palette = Array.from({ length: 11 }, (_, i) => ({ name: `Brand ${i + 1}`, color: `rgb(${i} 0 0)` }));
    const named = (i: number) => screen.getByRole("gridcell", { name: new RegExp(`^Brand ${i},`) });

    it("replaces the Lapis colors, with its own names and a short last row", async () => {
      const onValueChange = vi.fn();
      const { user } = await open({ palette, showValue: "name", onValueChange });
      expect(screen.getAllByRole("gridcell")).toHaveLength(11);
      expect(screen.getAllByRole("row")).toHaveLength(2);
      named(3).focus();
      await user.keyboard("{ArrowDown}");
      expect(named(3)).toHaveFocus();
      named(2).focus();
      await user.keyboard("{ArrowDown}{ArrowRight}");
      expect(named(11)).toHaveFocus();
      await user.keyboard("{Home}{End}{Enter}");
      expect(values(onValueChange)).toEqual(["#0a0000"]);
      expect(screen.getByRole("button", { name: "Brand color Brand 11, #0a0000" })).toBeInTheDocument();
    });

    it("leaves out what is not a color, with a warning, and has no tab when empty", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      await open({ palette: [{ name: "Bad", color: "nope" }], spectrum: true, sliders: true });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Bad"'));
      expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Spectrum", "Sliders"]);
      expect(screen.getByRole("group", { name: "Saturation and brightness" })).toBeInTheDocument();
    });
  });

  describe("format", () => {
    const submitted = (container: HTMLElement) => new FormData(container.querySelector("form")!).get("brand");

    it.each([
      ["hex", "#fb2c36", "#fb2c3680"],
      ["rgb", "rgb(251 44 54)", "rgb(251 44 54 / 50%)"],
      ["hsl", "hsl(357.1 96.3% 57.8%)", "hsl(357.1 96.3% 57.8% / 50.2%)"],
      ["oklch", "oklch(0.637 0.237 25.331)", "oklch(0.637 0.237 25.331 / 50%)"],
    ] as const)("returns and submits %s, with the opacity in its own syntax", async (format, opaque, translucent) => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();
      const user = userEvent.setup();
      const { container } = render(<form>{field({ format, alpha: true, name: "brand", onValueChange, onValueCommitted })}</form>);
      expect(submitted(container)).toBe("");
      await user.click(screen.getByRole("button"));
      await user.click(await screen.findByRole("gridcell", { name: /#fb2c36$/ }));
      expect(values(onValueCommitted)).toEqual([opaque]);
      const opacity = number("Opacity, percent");
      await user.clear(opacity);
      await user.type(opacity, "50{Enter}");
      expect(values(onValueChange).at(-1)).toBe(translucent);
      expect(values(onValueCommitted).at(-1)).toBe(translucent);
      expect(submitted(container)).toBe(translucent);
    });

    it("sets the code input, unless showValue does, which leaves the value alone", async () => {
      const onValueChange = vi.fn();
      const { user, unmount } = await open({ format: "rgb", codeInput: true, defaultValue: "rgb(255 0 0)", onValueChange });
      expect(codeInput()).toHaveValue("rgb(255 0 0)");
      expect(codeInput()).toHaveAttribute("placeholder", "rgb(32 92 252)");
      await user.clear(codeInput());
      await user.paste("#00ff00");
      expect(values(onValueChange).at(-1)).toBe("rgb(0 255 0)");
      unmount();
      await open({ format: "rgb", showValue: "hsl", codeInput: true, defaultValue: "rgb(255 0 0)", onValueChange });
      expect(codeInput()).toHaveValue("hsl(0 100% 50%)");
    });

    it("reads a value in any notation, and emits nothing for it", async () => {
      const onValueChange = vi.fn();
      await open({ format: "hsl", value: "#00ff00", codeInput: true, onValueChange });
      expect(codeInput()).toHaveValue("hsl(120 100% 50%)");
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("can change while it is open", async () => {
      const ui = (format: Props["format"]) => field({ format, defaultValue: "#ff0000", codeInput: true });
      const user = userEvent.setup();
      const { rerender } = render(ui("hex"));
      await user.click(screen.getByRole("button"));
      await screen.findByRole("dialog");
      rerender(ui("oklch"));
      expect(codeInput()).toHaveValue("oklch(0.628 0.25768 29.23)");
      rerender(ui("rgb"));
      expect(codeInput()).toHaveValue("rgb(255 0 0)");
    });
  });

  describe("details", () => {
    it("are the name and token, on both callbacks", async () => {
      const onValueChange = vi.fn();
      const onValueCommitted = vi.fn();
      const { user } = await open({ codeInput: true, alpha: true, onValueChange, onValueCommitted });
      await user.click(cell("Blue 700"));
      const blue = ["#1048e6", { name: "Dark blue", token: "blue-700" }];
      expect(onValueChange.mock.calls).toEqual([blue]);
      expect(onValueCommitted.mock.calls).toEqual([blue]);
      number("Opacity, percent").focus();
      await user.keyboard("{PageDown}");
      expect(onValueCommitted).toHaveBeenLastCalledWith("#1048e6e6", blue[1]);
      await user.clear(codeInput());
      const none = { name: undefined, token: undefined };
      expect(onValueChange).toHaveBeenLastCalledWith("", none);
      await user.type(codeInput(), "#123456{Enter}");
      expect(onValueChange).toHaveBeenLastCalledWith("#123456", none);
      expect(onValueCommitted).toHaveBeenLastCalledWith("#123456", none);
    });

    it("have no token for a color of the app's own", async () => {
      const onValueChange = vi.fn();
      const palette = [
        { name: "Midnight", color: "#14213d" },
        { name: "Our blue", color: "#1048e6" },
      ];
      const { user } = await open({ codeInput: true, palette, onValueChange });
      await user.click(screen.getByRole("gridcell", { name: "Midnight, #14213d" }));
      expect(onValueChange).toHaveBeenLastCalledWith("#14213d", { name: "Midnight", token: undefined });
      await user.click(screen.getByRole("gridcell", { name: "Our blue, #1048e6" }));
      expect(onValueChange).toHaveBeenLastCalledWith("#1048e6", { name: "Our blue", token: "blue-700" });
    });
  });

  describe("palette rows", () => {
    const row = (name: string, length: number) =>
      Array.from({ length }, (_, i) => ({ name: `${name}${i + 1}`, color: `rgb(${name.charCodeAt(0)} ${i} 0)` }));
    const palette = [row("A", 4), row("B", 2), row("C", 11)];
    const named = (name: string) => screen.getByRole("gridcell", { name: new RegExp(`^${name},`) });

    it("follow the lists, and wrap after nine", async () => {
      await open({ palette });
      expect(screen.getAllByRole("row").map((el) => within(el).getAllByRole("gridcell").length)).toEqual([4, 2, 9, 2]);
    });

    it("are what the keyboard moves over, past rows that are too short", async () => {
      const { user } = await open({ palette });
      named("A4").focus();
      const press = async (keys: string, name: string) => {
        await user.keyboard(keys);
        expect(named(name), keys).toHaveFocus();
        expect(screen.getAllByRole("gridcell").filter((el) => el.tabIndex === 0)).toEqual([named(name)]);
      };
      await press("{ArrowRight}", "A4");
      await press("{ArrowDown}", "C4");
      await press("{ArrowDown}", "C4");
      await press("{ArrowUp}", "A4");
      await press("{Home}", "A1");
      await press("{ArrowDown}", "B1");
      await press("{End}", "B2");
      await press("{ArrowRight}", "B2");
      await press("{ArrowDown}{ArrowDown}", "C11");
      await press("{ArrowUp}{End}", "C9");
      await press("{Control>}{End}{/Control}", "C11");
      await press("{Control>}{Home}{/Control}", "A1");
    });
  });

  describe("vivid palette colors", () => {
    const palette = [
      { name: "Signal", color: "oklch(0.65 0.29 29)" },
      { name: "Plain", color: "#1048e6" },
    ];
    const paint = (name: RegExp) => screen.getByRole("gridcell", { name }).querySelector("span")!.style.getPropertyValue("--paint");

    it("are painted and returned exactly in oklch", async () => {
      const onValueChange = vi.fn();
      // The code input keeps the popover open after the pick.
      const { user } = await open({ palette, format: "oklch", codeInput: true, onValueChange });
      expect(paint(/^Signal/)).toBe("oklch(0.65 0.29 29)");
      expect(screen.getByRole("gridcell", { name: /^Signal/ })).toHaveAccessibleName("Signal, about #ff0000");
      await user.click(screen.getByRole("gridcell", { name: /^Signal/ }));
      expect(onValueChange).toHaveBeenLastCalledWith("oklch(0.65 0.29 29)", { name: "Signal", token: undefined });
      expect(screen.getByRole("gridcell", { name: /^Signal/ })).toHaveAttribute("aria-selected", "true");
    });

    it("are painted as the hex that is returned in sRGB, with a warning", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const onValueChange = vi.fn();
      const { user, unmount } = await open({ palette, onValueChange });
      expect(paint(/^Signal/)).toBe("#ff0000");
      await user.click(screen.getByRole("gridcell", { name: "Signal, #ff0000" }));
      expect(values(onValueChange)).toEqual(["#ff0000"]);
      unmount();
      render(field({ palette: structuredClone(palette) }));
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"Signal".*format="oklch"/));
    });

    it("match a saved hex, in both", async () => {
      for (const format of ["hex", "oklch"] as const) {
        const { unmount } = await open({ format, defaultValue: "#205cfc" });
        expect(screen.getByRole("gridcell", { selected: true })).toHaveAccessibleName(/^Blue, .*#205cfc$/);
        unmount();
      }
      // But not another color that only comes out as the same hex.
      await open({ format: "oklch", defaultValue: "oklch(0.546 0.2451 264)" });
      expect(screen.queryByRole("gridcell", { selected: true })).not.toBeInTheDocument();
    });
  });

  describe("palette warnings", () => {
    const warnings = (props: Props) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { rerender } = render(field(props));
      rerender(field({ ...props, palette: structuredClone(props.palette) }));
      return warn.mock.calls.map(([text]) => text as string);
    };

    it("are for two colors with the same hex, only in sRGB", () => {
      const palette = [
        { name: "One", color: "oklch(0.546 0.2451 264)" },
        { name: "Two", color: "oklch(0.546 0.245 264)" },
      ];
      expect(warnings({ palette, format: "oklch" })).toEqual([]);
      expect(warnings({ palette }).filter((text) => text.includes("both #205cfc"))).toEqual([expect.stringMatching(/"One" and "Two"/)]);
    });

    it("are for a name used twice", () => {
      const palette = [
        { name: "Same", color: "#111111" },
        { name: "Same", color: "#222222" },
      ];
      expect(warnings({ palette })).toEqual([expect.stringContaining('named "Same"')]);
    });

    it("are not for the Lapis palette, or one without mistakes", () => {
      expect(warnings({})).toEqual([]);
      expect(warnings({ palette: [{ name: "Fine", color: "hsl(120 100% 50%)" }] })).toEqual([]);
    });
  });

  describe("oklch", () => {
    const wide = (props: Props, tab?: string) => open({ format: "oklch", spectrum: true, sliders: true, ...props }, tab);

    it("leaves a color past Display P3 alone when opened, and when its opacity changes", async () => {
      const onValueChange = vi.fn();
      const { user } = await wide({ alpha: true, defaultValue: "oklch(0.70123456 0.4 150)", onValueChange }, "Sliders");
      expect(number("Chroma, 0 to 0.37")).toHaveValue(0.37);
      await user.click(screen.getByRole("tab", { name: "Spectrum" }));
      expect(onValueChange).not.toHaveBeenCalled();
      number("Opacity, percent").focus();
      await user.keyboard("{ArrowDown}");
      expect(values(onValueChange)).toEqual(["oklch(0.70123456 0.4 150 / 99%)"]);
    });

    it("has sliders for lightness, chroma and hue, where chroma gives way and comes back", async () => {
      const onValueChange = vi.fn();
      const { user } = await wide({ defaultValue: "oklch(0.65 0.25 29)", onValueChange }, "Sliders");
      const last = () => values(onValueChange).at(-1)!;
      expect(slider("Lightness")).toHaveAttribute("aria-valuetext", "65%");
      expect(slider("Chroma")).toHaveAttribute("aria-valuetext", "0.25, outside sRGB");
      expect(slider("Hue")).toHaveAttribute("aria-valuetext", "29 degrees");
      const lightness = number("Lightness, percent");
      lightness.focus();
      await user.keyboard("{PageUp}{PageUp}");
      expect(last()).toMatch(/^oklch\(0\.85 0\.1\d+ 29\)$/);
      expect(slider("Chroma").getAttribute("aria-valuetext")).toContain("the most for this lightness and hue");
      await user.keyboard("{PageDown}{PageDown}");
      expect(last()).toBe("oklch(0.65 0.25 29)");
      const chroma = number("Chroma, 0 to 0.37");
      await user.clear(chroma);
      await user.type(chroma, "0.1{Enter}");
      expect(last()).toBe("oklch(0.65 0.1 29)");
      await user.keyboard("{ArrowUp}{Shift>}{ArrowUp}{/Shift}");
      expect(last()).toBe("oklch(0.65 0.111 29)");
      await user.clear(chroma);
      await user.type(chroma, "0.37{Enter}");
      expect((chroma as HTMLInputElement).valueAsNumber).toBeLessThan(0.31);
      slider("Hue").focus();
      await user.keyboard("{ArrowRight}");
      expect(last()).toMatch(/^oklch\(0\.65 0\.[23]\d* 30\)$/);
    });

    it("keeps the chroma asked for when the value is controlled, and the hue of a grey", async () => {
      function Controlled() {
        const [value, setValue] = useState<ColorValue<"oklch">>("oklch(0.65 0.25 29)");
        return <ColorPicker aria-label="Color" format="oklch" sliders showValue="oklch" value={value} onValueChange={setValue} />;
      }
      const user = userEvent.setup();
      render(<Controlled />);
      await user.click(screen.getByRole("button"));
      await user.click(await screen.findByRole("tab", { name: "Sliders" }));
      const shows = (text: string) => expect(screen.getByRole("button", { name: /^Color/ }).querySelector(".truncate")).toHaveTextContent(text);
      slider("Lightness").focus();
      await user.keyboard("{End}");
      shows("oklch(1 0 29)");
      await user.keyboard("{Home}");
      shows("oklch(0 0 29)");
      number("Lightness, percent").focus();
      await user.clear(number("Lightness, percent"));
      await user.keyboard("65{Enter}");
      shows("oklch(0.65 0.25 29)");
      slider("Hue").focus();
      await user.keyboard("{End}");
      expect(number("Hue, degrees")).toHaveValue(360);
    });

    it("marks the edge of sRGB in the spectrum with srgbLine, explained in words", async () => {
      const onValueChange = vi.fn();
      const { user, dialog, unmount } = await wide({ srgbLine: true, defaultValue: "#ff0000", onValueChange }, "Spectrum");
      const area = screen.getByRole("group", { name: "Saturation and brightness" });
      expect(area).toHaveAccessibleDescription(/edge of sRGB/);
      expect(dialog.querySelector("[data-slot=color-picker-srgb-edge]")).toBeInTheDocument();
      expect(slider("Saturation").getAttribute("aria-valuetext")).not.toContain("outside");
      slider("Saturation").focus();
      await user.keyboard("{PageUp}{PageUp}{End}");
      expect(slider("Saturation")).toHaveAttribute("aria-valuetext", "Saturation 100%, brightness 100%, outside sRGB");
      expect(values(onValueChange).at(-1)).toMatch(/^oklch\(0\.6\d* 0\.29\d* /);
      unmount();
      const off = await wide({ defaultValue: "oklch(0.65 0.29 29)" }, "Spectrum");
      expect(document.querySelector("[data-slot=color-picker-srgb-edge]")).not.toBeInTheDocument();
      expect(screen.getByRole("group", { name: "Saturation and brightness" })).not.toHaveAccessibleDescription();
      expect(slider("Saturation").getAttribute("aria-valuetext")).not.toContain("outside");
      off.unmount();
      await open({ spectrum: true, srgbLine: true }, "Spectrum");
      expect(document.querySelector("[data-slot=color-picker-srgb-edge]")).not.toBeInTheDocument();
    });

    it("marks a hex as approximate outside sRGB, for the eye and the ear", async () => {
      const { unmount } = await wide({ showValue: "hex", codeInput: true, defaultValue: "oklch(0.65 0.29 29)" });
      const button = screen.getByRole("button", { name: /^Brand/ });
      expect(button.querySelector(".truncate")).toHaveTextContent("≈ #ff0000");
      expect(button).toHaveAccessibleName("Brand color about #ff0000");
      expect(codeInput()).toHaveValue("#ff0000");
      expect(codeInput()).toHaveAccessibleDescription(/outside sRGB/);
      expect(screen.getByText("≈")).toBeInTheDocument();
      unmount();
      await wide({ showValue: "rgb", codeInput: true, defaultValue: "#336699" });
      expect(screen.getByRole("button", { name: /^Brand/ })).toHaveAccessibleName("Brand color rgb(51 102 153), #336699");
      expect(codeInput()).not.toHaveAttribute("aria-describedby");
    });

    it("takes the hex of the eyedropper", async () => {
      mockEyeDropper(async () => ({ sRGBHex: "#336699" }));
      const onValueChange = vi.fn();
      const { user } = await wide({ eyeDropper: true, onValueChange });
      await user.click(screen.getByRole("button", { name: "Pick from screen" }));
      await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Picked #336699"));
      const [value] = values(onValueChange);
      expect(value).toMatch(/^oklch\(/);
      expect(toHex(value!)).toBe("#336699");
    });
  });

  describe("rendering", () => {
    it("does nothing for the popover while it is closed", async () => {
      rendered.cells = 0;
      const showValue = vi.fn(() => "Text");
      const { rerender } = render(field({ value: "#205cfc", showValue }));
      rerender(field({ value: "#1048e6", showValue }));
      expect(rendered.cells).toBe(0);
      // Only for the text on the button, not for each color.
      expect(showValue.mock.calls.length).toBeLessThan(10);
      await userEvent.click(screen.getByRole("button"));
      await screen.findByRole("dialog");
      expect(rendered.cells).toBeGreaterThanOrEqual(99);
    });

    it.each([
      ["uncontrolled", undefined],
      ["controlled, with everything inline", "#205cfc"],
    ])("renders no palette cell during an opacity drag, %s", async (_, initial) => {
      function Picker() {
        const [value, setValue] = useState(initial);
        const inline = initial && {
          value,
          palette: [{ name: "Ours", color: "#205cfc" }, { name: "Other", color: "#123456" }],
          showValue: ({ name, hex }: { name?: string; hex: string }) => name ?? hex,
          onValueChange: (next: string) => setValue(next),
        };
        return field({ alpha: true, codeInput: true, ...(inline || { defaultValue: "#205cfc" }) });
      }
      const user = userEvent.setup();
      render(<Picker />);
      await user.click(screen.getByRole("button"));
      await screen.findByRole("dialog");
      // Leaving the palette moves its tab stop.
      act(() => slider("Opacity").focus());
      rendered.cells = 0;
      await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}{PageDown}");
      expect(slider("Opacity")).toHaveAttribute("aria-valuetext", "87%");
      expect(rendered.cells).toBe(0);
      await user.clear(codeInput());
      await user.paste("#1048e6");
      expect(rendered.cells).toBeGreaterThan(0);
    });
  });

  describe("types", () => {
    // Checked by `pnpm typecheck`. Rendered as well, so that they are not only types.
    it("take a string or a value in the format, and return the format", () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      function Accepted() {
        const [typed, setTyped] = useState<ColorValue>("#1048e6");
        const [text, setText] = useState("#1048e6");
        const [optional, setOptional] = useState<string>();
        const [oklch, setOklch] = useState<ColorValue<"oklch">>("");
        const hex = (value: `#${string}`) => value;
        return (
          <>
            <ColorPicker />
            <ColorPicker value={typed} onValueChange={setTyped} />
            <ColorPicker value={text} onValueChange={setText} onValueCommitted={setText} />
            <ColorPicker value={optional} onValueChange={setOptional} />
            <ColorPicker format="oklch" value={text} onValueChange={setText} />
            <ColorPicker format="oklch" value={oklch} onValueChange={setOklch} onValueCommitted={(value, { name, token }) => [value, name, token]} />
            <ColorPicker format="rgb" defaultValue="rgb(1 2 3)" />
            <ColorPicker defaultValue="" onValueChange={(value) => value && hex(value)} />
          </>
        );
      }
      function Rejected() {
        const [oklch] = useState<ColorValue<"oklch">>("");
        const [, setHex] = useState<ColorValue>("");
        return (
          <>
            {/* @ts-expect-error not a color */}
            <ColorPicker value="red" />
            {/* @ts-expect-error a hex picker doesn't return oklch() */}
            <ColorPicker defaultValue="oklch(0.6 0.2 40)" />
            {/* @ts-expect-error nor hold state for one */}
            <ColorPicker value={oklch} />
            {/* @ts-expect-error a hex setter in an oklch picker */}
            <ColorPicker format="oklch" onValueChange={setHex} />
            {/* @ts-expect-error a hex in an oklch picker */}
            <ColorPicker format="oklch" value="#1048e6" />
            {/* @ts-expect-error unknown format */}
            <ColorPicker format="p3" />
          </>
        );
      }
      render(
        <>
          <Accepted />
          <Rejected />
        </>,
      );
      expect(screen.getAllByRole("button")).toHaveLength(14);
    });
  });

  describe("form", () => {
    const submitted = (form: HTMLFormElement) => new FormData(form).get("brand");

    it("submits the color, not what is being typed", async () => {
      const user = userEvent.setup();
      const { container } = render(<form>{field({ name: "brand", codeInput: true, defaultValue: "#205cfc" })}</form>);
      const form = container.querySelector("form")!;
      expect(submitted(form)).toBe("#205cfc");
      await user.click(screen.getByRole("button"));
      await user.type(await screen.findByRole("textbox"), "z");
      expect(submitted(form)).toBe("#205cfc");
    });

    it("blocks a native submit without a required color, and says it is required", () => {
      const ui = (value: string) => <form>{field({ name: "brand", required: true, value })}</form>;
      const { container, rerender } = render(ui(""));
      const form = container.querySelector("form")!;
      expect(form.checkValidity()).toBe(false);
      expect(screen.getByRole("button")).toHaveAccessibleDescription("Required");
      rerender(ui("#205cfc"));
      expect(form.checkValidity()).toBe(true);
      expect(submitted(form)).toBe("#205cfc");
    });
  });

  describe("disabled", () => {
    it.each([
      ["its own prop", field({ codeInput: true, eyeDropper: true, disabled: true, name: "brand", defaultValue: "#205cfc" })],
      [
        "a FieldSet",
        <FieldSet key="set" disabled>
          {field({ codeInput: true, eyeDropper: true, name: "brand", defaultValue: "#205cfc" })}
        </FieldSet>,
      ],
    ])("by %s, opens nothing and submits nothing", async (_, ui) => {
      mockEyeDropper(async () => ({ sRGBHex: "#fb2c36" }));
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      const { container } = render(<form>{ui}</form>);
      const button = screen.getByRole("button");
      expect(button).toBeDisabled();
      await user.click(button);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(new FormData(container.querySelector("form")!).get("brand")).toBeNull();
      await user.tab();
      expect(document.body).toHaveFocus();
    });
  });

  describe("axe", () => {
    it("has no violations as a base picker, open", async () => {
      const { container, dialog } = await open({ defaultValue: "#205cfc", required: true });
      await expectNoAxeViolations(container);
      await expectNoAxeViolations(dialog);
    });

    it("has no violations with everything on, open, in every tab", async () => {
      mockEyeDropper(async () => ({ sRGBHex: "#fb2c36" }));
      const { container, dialog, user } = await open({
        defaultValue: "#205cfc80",
        codeInput: true,
        eyeDropper: true,
        spectrum: true,
        sliders: true,
        alpha: true,
      });
      for (const tab of ["Palette", "Spectrum", "Sliders"]) {
        await user.click(screen.getByRole("tab", { name: tab }));
        slider("Opacity");
        await expectNoAxeViolations(container);
        await expectNoAxeViolations(dialog);
      }
    });

    it("has no violations in oklch with palette rows, in every tab", async () => {
      const { container, dialog, user } = await open({
        format: "oklch",
        showValue: "hex",
        palette: [[{ name: "A", color: "#111111" }], [{ name: "B", color: "oklch(0.65 0.29 29)" }, { name: "C", color: "#333333" }]],
        defaultValue: "oklch(0.65 0.29 29)",
        codeInput: true,
        spectrum: true,
        sliders: true,
      });
      for (const tab of ["Palette", "Spectrum", "Sliders"]) {
        await user.click(screen.getByRole("tab", { name: tab }));
        if (tab !== "Palette") slider("Hue");
        await expectNoAxeViolations(container);
        await expectNoAxeViolations(dialog);
      }
    });
  });
});
