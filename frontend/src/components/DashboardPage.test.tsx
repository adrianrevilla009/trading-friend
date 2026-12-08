import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Api } from "../api";
import type { Agent, BotStatus, Performance } from "../types";
import { DashboardPage, checksOf } from "./DashboardPage";

const agent = (id: string, over: Partial<Agent> = {}): Agent => ({
  id,
  strategyId: "trend",
  params: {},
  universe: ["IE00B4L5Y983"],
  capital: 40,
  steps: [],
  mode: "DEMO",
  state: "ACTIVE",
  ...over,
});

const status: BotStatus = {
  takenAt: "2026-12-08T10:00:00Z",
  killSwitchActive: false,
  killSwitchReason: null,
  killSwitchChangedAt: null,
  lastBarDate: "2026-12-08",
  lastTradingDay: "2026-12-07",
  lastArenaDay: null,
  openOrders: 1,
  staleUnknownOrders: 0,
  stuckTradingDays: 0,
  failedTradingDays: 0,
  criticalIssues30d: 3,
};

function perf(id: string, equities: number[], capital = 40): Performance {
  const last = equities[equities.length - 1] ?? capital;
  return {
    agentId: id,
    capital,
    summary: equities.length === 0
      ? { day: null, equity: null, profit: null, profitPct: null, cash: null, invested: null, fees: null, maxDrawdown: null }
      : { day: "2026-12-02", equity: last, profit: last - capital, profitPct: (last - capital) / capital, cash: 20, invested: 10, fees: 1, maxDrawdown: 0 },
    points: equities.map((e, i) => ({ day: `2026-12-0${i + 1}`, equity: e, cash: 20, invested: 10, fees: 1 })),
  };
}

function api(perfs: Record<string, Performance>): Api {
  return {
    performance: vi.fn((id: string) => Promise.resolve(perfs[id])),
    orders: vi.fn((id: string) =>
      Promise.resolve(id === "a" ? [{ id: "o1", createdAt: "2026-12-02T21:30:00Z", isin: "US0378331005", side: "BUY", amount: 10, state: "FILLED", note: "" }] : []),
    ),
  } as unknown as Api;
}

describe("checksOf", () => {
  it("marks an active kill switch and stale orders as needing attention, and data issues as to review", () => {
    const checks = checksOf({ ...status, killSwitchActive: true, killSwitchReason: "manual", staleUnknownOrders: 2 });
    expect(checks.find((c) => c.label.startsWith("Interruptor"))).toMatchObject({ value: "ACTIVO", level: "bad", detail: "manual" });
    expect(checks.find((c) => c.label.startsWith("Órdenes de resultado"))?.level).toBe("bad");
    expect(checks.find((c) => c.label.startsWith("Incidencias"))?.level).toBe("warn");
  });

  it("is all fine for a quiet bot", () => {
    expect(checksOf({ ...status, criticalIssues30d: 0 }).every((c) => c.level === "ok")).toBe(true);
  });
});

describe("DashboardPage", () => {
  it("adds up the agents with data, draws one line per agent and lists the latest orders", async () => {
    const a = agent("a");
    const b = agent("b");
    render(
      <DashboardPage
        api={api({ a: perf("a", [40, 44]), b: perf("b", [40, 38]) })}
        agents={[a, b]}
        status={status}
        onOpenAgent={() => {}}
        onCreate={() => {}}
      />,
    );

    // 44 + 38 = 82 against a capital of 80
    expect(await screen.findByText("82,00")).toBeInTheDocument();
    expect(screen.getByText("capital 80,00")).toBeInTheDocument();
    expect(screen.getByText("+2,00")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Valor al cierre de cada día: a 44, b 38 el 2026-12-02/ })).toBeInTheDocument();
    const row = screen.getByText("US0378331005").closest("tr") as HTMLElement;
    expect(within(row).getByText("a")).toBeInTheDocument();
    expect(within(row).getByText("Compra")).toBeInTheDocument();
  });

  it("shows an agent without any recorded day with its initial capital and no chart", async () => {
    render(
      <DashboardPage api={api({ a: perf("a", []) })} agents={[agent("a")]} status={status} onOpenAgent={() => {}} onCreate={() => {}} />,
    );
    expect(await screen.findByText("capital inicial")).toBeInTheDocument();
    expect(screen.getByText(/Todavía no hay ningún día registrado/)).toBeInTheDocument();
    expect(screen.getByText("sin historial")).toBeInTheDocument();
  });

  it("opens an agent from its card", async () => {
    const onOpenAgent = vi.fn();
    render(<DashboardPage api={api({ a: perf("a", [40, 41]) })} agents={[agent("a")]} status={status} onOpenAgent={onOpenAgent} onCreate={() => {}} />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Ver rendimiento de a" }));
    expect(onOpenAgent).toHaveBeenCalledWith("a");
  });

  it("shows the checks of the bot with a word for each level", async () => {
    render(<DashboardPage api={api({ a: perf("a", []) })} agents={[agent("a")]} status={{ ...status, killSwitchActive: true, killSwitchReason: "x" }} onOpenAgent={() => {}} onCreate={() => {}} />);
    const list = await screen.findByRole("list", { name: "Estado del bot" });
    expect(within(list).getByText("ACTIVO")).toBeInTheDocument();
    expect(within(list).getByText("Atención:", { exact: false })).toBeInTheDocument();
  });

  it("says so when the status cannot be read", async () => {
    render(<DashboardPage api={api({ a: perf("a", []) })} agents={[agent("a")]} status={null} onOpenAgent={() => {}} onCreate={() => {}} />);
    expect(await screen.findByText(/No se pudo leer el estado del bot/)).toBeInTheDocument();
  });

  it("invites to create the first agent when there are none", async () => {
    const onCreate = vi.fn();
    render(<DashboardPage api={api({})} agents={[]} status={status} onOpenAgent={() => {}} onCreate={onCreate} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Crear agente" }));
    expect(onCreate).toHaveBeenCalled();
  });
});
