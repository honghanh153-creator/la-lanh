import { QueryClient } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { forgetHiddenData } from "./forgetHiddenData";
import { requestQuickHide, useStillShown } from "./quickHide";

const CANARY = "canary-7f3a9c";
const queryData = (client: QueryClient) => JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data));

describe("forgetHiddenData (US-28 AC-CN05)", () => {
  it("drops cached answers and finished changes", async () => {
    const client = new QueryClient();
    client.setQueryData(["note"], CANARY);
    await client.getMutationCache().build(client, { mutationFn: (text: string) => Promise.resolve(text) }).execute(CANARY);
    forgetHiddenData(client);
    expect(client.getQueryCache().getAll()).toEqual([]);
    expect(client.getMutationCache().getAll()).toEqual([]);
  });

  it("an answer that lands after hiding is not put back", async () => {
    const client = new QueryClient();
    let land: (text: string) => void = () => undefined;
    const asked = client
      .fetchQuery({ queryKey: ["late"], queryFn: () => new Promise<string>((resolve) => { land = resolve; }) })
      .catch(() => undefined);
    await vi.waitFor(() => expect(client.isFetching()).toBe(1));
    forgetHiddenData(client);
    land(CANARY);
    await asked;
    expect(queryData(client)).not.toContain(CANARY);
  });

  it("lets a save already sent finish, then forgets it", async () => {
    const client = new QueryClient();
    let finish: () => void = () => undefined;
    const saved = vi.fn();
    const saving = client.getMutationCache().build(client, {
      mutationFn: () => new Promise<void>((resolve) => { finish = resolve; }),
      onSuccess: saved,
    }).execute(undefined);
    await vi.waitFor(() => expect(client.isMutating()).toBe(1));
    forgetHiddenData(client);
    expect(client.getMutationCache().getAll()).toHaveLength(1);
    finish();
    await saving;
    expect(saved).toHaveBeenCalledTimes(1);
    expect(client.getMutationCache().getAll()).toEqual([]);
  });
});

describe("useStillShown", () => {
  it("is true until Che nhanh is pressed, and true again for a screen opened afterwards", () => {
    const before = renderHook(() => useStillShown());
    expect(before.result.current()).toBe(true);
    act(() => requestQuickHide());
    expect(before.result.current()).toBe(false);
    const after = renderHook(() => useStillShown());
    expect(after.result.current()).toBe(true);
  });
});
