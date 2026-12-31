import * as React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Callout,
  CalloutActions,
  CalloutBeacon,
  CalloutClose,
  CalloutDescription,
  type CalloutProps,
} from "@ctrl-k/lapis-react/components/callout";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@ctrl-k/lapis-react/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ctrl-k/lapis-react/components/dropdown-menu";

type ItemProps = Partial<CalloutProps> & {
  name: string;
  beacon?: boolean;
  onUse?: () => void;
  /** An app that doesn't set `active` to false. */
  forgetful?: boolean;
  parts?: React.ReactNode;
};

/** A control and what introduces it. */
function Item({ name, beacon, onUse, forgetful, onDismiss, active = true, parts, ...props }: ItemProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = React.useState(false);
  const Component = beacon ? CalloutBeacon : Callout;
  return (
    <>
      <button ref={ref} onClick={onUse}>
        {name}
      </button>
      <Component
        anchor={ref}
        title={`${name} title`}
        active={active && !seen}
        onDismiss={() => {
          onDismiss?.();
          if (!forgetful) setSeen(true);
        }}
        {...props}
      >
        {parts ?? (
          <>
            <CalloutDescription>About {name}.</CalloutDescription>
            <CalloutActions>
              <a href="#more">Learn more</a>
              <CalloutClose />
            </CalloutActions>
          </>
        )}
      </Component>
    </>
  );
}

const dialog = (name: string) => screen.findByRole("dialog", { name: `${name} title` });
const gone = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
const button = (name: string) => screen.getByRole("button", { name });
const beaconOf = (name: string) => screen.findByRole("button", { name: `New: ${name} title` });

afterEach(() => vi.restoreAllMocks());

describe("Callout", () => {
  it("opens by itself, announced and without taking focus", async () => {
    const { baseElement } = render(<Item name="Search" />, { wrapper: React.StrictMode });
    const popup = await dialog("Search");
    expect(popup).toHaveAccessibleDescription("About Search.");
    expect(popup).toHaveAttribute("data-slot", "callout");
    expect(popup).toHaveAttribute("data-variant", "feature");
    expect(document.body).toHaveFocus();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("New: Search title. About Search."));
    await expectNoAxeViolations(baseElement);
  });

  it("shows the variant's word, which can be translated", async () => {
    render(<Item name="Compare" variant="beta" />);
    expect(await screen.findByRole("dialog", { name: "Compare title Beta" })).toBeInTheDocument();
    render(<Item name="Export" beacon variant="preview" label="Vorschauversion" />);
    expect(await screen.findByRole("button", { name: "Vorschauversion: Export title" })).toBeInTheDocument();
  });

  it("stays on a click outside, and closes with its button even if the app keeps it active", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const { rerender } = render(<Item name="Search" forgetful onDismiss={onDismiss} />);
    await dialog("Search");
    await user.click(document.body);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onDismiss).not.toHaveBeenCalled();

    await user.click(button("Got it"));
    expect(onDismiss).toHaveBeenCalledOnce();
    await gone();
    expect(button("Search")).toHaveFocus();

    rerender(<Item name="Search" forgetful active={false} />);
    rerender(<Item name="Search" forgetful />);
    expect(await dialog("Search")).toBeInTheDocument();
  });

  it("is dismissed with Escape from anywhere but another popup or an open combobox", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <>
        <Item name="Search" onDismiss={onDismiss} />
        <div role="dialog" aria-label="Other">
          <input aria-label="In other" />
        </div>
        <input role="combobox" aria-expanded="true" aria-controls="x" aria-label="Combobox" />
        <button>Elsewhere</button>
      </>,
    );
    await dialog("Search");
    for (const field of [screen.getByLabelText("In other"), screen.getByRole("combobox")]) {
      await user.click(field);
      await user.keyboard("{Escape}");
    }
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => button("Elsewhere").focus());
    await user.keyboard("{Escape}");
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(button("Elsewhere")).toHaveFocus();
  });

  it("is dismissed by using the control, which still does its job", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const onUse = vi.fn();
    render(<Item name="Search" onDismiss={onDismiss} onUse={onUse} />);
    await dialog("Search");
    act(() => button("Search").focus());
    await user.keyboard("{Enter}");
    expect(onUse).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
    await gone();
  });

  it("is dismissed when the keyboard opens its control's menu", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    function Page() {
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger ref={ref}>Tools</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Copy</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Callout anchor={ref} title="Tools title" active onDismiss={onDismiss}>
            <CalloutClose />
          </Callout>
        </>
      );
    }
    render(<Page />);
    await dialog("Tools");
    button("Tools").focus();
    await user.keyboard("{ArrowDown}");
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    expect(onDismiss).toHaveBeenCalledOnce();
    await gone();
  });

  it("opens one at a time, and the others show beacons", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <>
        <Item name="One" onDismiss={onDismiss} />
        <Item name="Two" priority={1} onDismiss={onDismiss} />
      </>,
    );
    await dialog("Two");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    await user.click(await beaconOf("One"));
    await dialog("One");
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(await beaconOf("Two")).toBeInTheDocument();
    expect(onDismiss).not.toHaveBeenCalled();

    await user.click(button("Got it"));
    await gone();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("waits while a dialog covers its control", async () => {
    const page = (open: boolean) => (
      <>
        <Item name="Search" />
        <Dialog open={open}>
          <DialogContent>
            <DialogTitle>Settings</DialogTitle>
          </DialogContent>
        </Dialog>
      </>
    );
    const { rerender } = render(page(true));
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
    expect(screen.queryByText("Search title")).not.toBeInTheDocument();
    rerender(page(false));
    expect(await dialog("Search")).toBeInTheDocument();
  });

  it("goes into the dialog its control is in, and Escape closes only the callout", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog defaultOpen onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Settings</DialogTitle>
          <Item name="Search" />
        </DialogContent>
      </Dialog>,
    );
    const popup = await dialog("Search");
    const settings = screen.getByRole("dialog", { name: "Settings" });
    expect(settings.closest("[data-base-ui-portal]")).toContainElement(popup);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(popup).not.toBeInTheDocument());
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("finds and announces a control in a dialog that it is written outside of", async () => {
    const user = userEvent.setup();
    function Page() {
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <>
          <Dialog>
            <DialogTrigger>Open</DialogTrigger>
            <DialogContent>
              <DialogTitle>Settings</DialogTitle>
              <button ref={ref}>Search</button>
            </DialogContent>
          </Dialog>
          <Callout anchor={ref} title="Search title" active>
            <CalloutClose />
          </Callout>
        </>
      );
    }
    render(<Page />);
    await user.click(button("Open"));
    expect(await dialog("Search")).toBeInTheDocument();
    // By role, so not in what the dialog hides from screen readers.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("New: Search title."));
  });

  it("renders nothing on the server or without an anchor", () => {
    expect(renderToString(<Item name="Search" />)).toBe("<button>Search</button>");
    const { container } = render(<Callout anchor={{ current: null }} title="Lost" active />);
    expect(container).toBeEmptyDOMElement();
  });

  it("warns when it has no CalloutClose", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Item name="Search" parts={<CalloutDescription>Text</CalloutDescription>} />);
    await dialog("Search");
    await waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining("CalloutClose")));
  });
});

describe("CalloutBeacon", () => {
  it("opens only on a click, and takes focus", async () => {
    const user = userEvent.setup();
    const { baseElement } = render(<Item name="Export" beacon />);
    const beacon = await beaconOf("Export");
    expect(beacon).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await expectNoAxeViolations(baseElement);

    await user.click(beacon);
    const popup = await dialog("Export");
    await waitFor(() => expect(popup).toContainElement(document.activeElement as HTMLElement));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("stays after Escape, a click outside or a second click", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Item name="Export" beacon onDismiss={onDismiss} />);
    const beacon = await beaconOf("Export");
    for (const close of [() => user.keyboard("{Escape}"), () => user.click(beacon), () => user.click(document.body)]) {
      await user.click(beacon);
      const popup = await dialog("Export");
      await waitFor(() => expect(popup).toContainElement(document.activeElement as HTMLElement));
      await close();
      await gone();
      expect(beacon).toBeInTheDocument();
    }
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("gets focus back when its popup closes", async () => {
    const user = userEvent.setup();
    render(<Item name="Export" beacon />);
    const beacon = await beaconOf("Export");
    await user.click(beacon);
    const popup = await dialog("Export");
    await waitFor(() => expect(popup).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(beacon).toHaveFocus());
  });

  it("goes away once dismissed, with focus on the control", async () => {
    const user = userEvent.setup();
    render(<Item name="Export" beacon />);
    const beacon = await beaconOf("Export");
    await user.click(beacon);
    await dialog("Export");
    await user.click(button("Got it"));
    await waitFor(() => expect(beacon).not.toBeInTheDocument());
    expect(button("Export")).toHaveFocus();
  });

  it("is dismissed by using the control while closed", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Item name="Export" beacon onDismiss={onDismiss} />);
    const beacon = await beaconOf("Export");
    await user.click(button("Export"));
    expect(onDismiss).toHaveBeenCalledOnce();
    await waitFor(() => expect(beacon).not.toBeInTheDocument());
  });
});
