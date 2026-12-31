import { StrictMode } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCopy } from "@ctrl-k/lapis-react/hooks/use-copy";
import { removeClipboard, stubClipboard } from "../../components/__tests__/clipboard";

const SECRET = "tok_secret_123";
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useCopy", () => {
  it("copies, then goes back to idle after 2 seconds", async () => {
    const writeText = stubClipboard();
    const { result } = renderHook(() => useCopy(), { wrapper: StrictMode });
    expect(result.current.status).toBe("idle");
    let copied: boolean | undefined;
    await act(async () => void (copied = await result.current.copy(SECRET)));
    expect(copied).toBe(true);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(SECRET);
    expect(result.current.status).toBe("copied");
    await wait(1999);
    expect(result.current.status).toBe("copied");
    await wait(1);
    expect(result.current.status).toBe("idle");
  });

  it("starts the 2 seconds again on a second copy", async () => {
    stubClipboard();
    const { result } = renderHook(() => useCopy());
    await act(() => result.current.copy("a"));
    await wait(1500);
    await act(() => result.current.copy("a"));
    await wait(1999);
    expect(result.current.status).toBe("copied");
    await wait(1);
    expect(result.current.status).toBe("idle");
  });

  it.each([
    ["writeText rejects", () => void stubClipboard(() => Promise.reject(new Error(`denied ${SECRET}`)))],
    ["there is no clipboard", removeClipboard],
  ])("reports an error until the next attempt when %s", async (_name, stub) => {
    stub();
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level));
    const { result } = renderHook(() => useCopy());
    let copied: boolean | undefined;
    await act(async () => void (copied = await result.current.copy(SECRET)));
    expect(copied).toBe(false);
    await wait(60_000);
    expect(result.current.status).toBe("error");
    for (const log of logs) expect(log).not.toHaveBeenCalled();

    let finish = () => {};
    stubClipboard(() => new Promise<void>((resolve) => (finish = resolve)));
    act(() => void result.current.copy(SECRET));
    expect(result.current.status).toBe("idle");
    await act(async () => finish());
    expect(result.current.status).toBe("copied");
  });

  it("ignores a slow earlier copy once a later one was started", async () => {
    const pending: { resolve: () => void; reject: () => void }[] = [];
    stubClipboard(() => new Promise<void>((resolve, reject) => pending.push({ resolve, reject })));
    const { result } = renderHook(() => useCopy());
    let first: Promise<boolean>;
    act(() => {
      first = result.current.copy("first");
      void result.current.copy("second");
    });
    await act(async () => pending[1]!.reject());
    expect(result.current.status).toBe("error");
    await act(async () => pending[0]!.resolve());
    expect(result.current.status).toBe("error");
    await expect(first!).resolves.toBe(true);
  });

  it("sets nothing after unmount, but still says whether it copied", async () => {
    let finish = () => {};
    stubClipboard(() => new Promise<void>((resolve) => (finish = resolve)));
    const { result, unmount } = renderHook(() => useCopy());
    let copied: Promise<boolean>;
    act(() => void (copied = result.current.copy("a")));
    unmount();
    finish();
    await expect(copied!).resolves.toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears its timer on unmount", async () => {
    stubClipboard();
    const { result, unmount } = renderHook(() => useCopy());
    await act(() => result.current.copy("a"));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
