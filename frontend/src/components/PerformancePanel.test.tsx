import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import type { Api } from "../api";
import type { OrderRow, Performance } from "../types";
import { PerformancePanel } from "./PerformancePanel";

const performance: Performance = {
  agentId: "a",
  capital: 40,
  summary: { day: "2026-12-02", equity: 45, profit: 5, profitPct: 0.125, cash: 29, invested: 10, fees: 2, maxDrawdown: 0.1 },
  points: [
    { day: "2026-12-01", equity: 40, cash: 29, invested: 10, fees: 1 },
    { day: "2026-12-02", equity: 45, cash: 29, invested: 10, fees: 2 },
  ],
};
const orders: OrderRow[] = [
  { id: "1", createdAt: "2026-12-01T21:30:05Z", isin: "US0378331005", side: "BUY", amount: 10, state: "FILLED", note: "" },
];

function api(p: Promise<Performance>, o: Promise<OrderRow[]>): Api {
  return { performance: vi.fn().mockReturnValue(p), orders: vi.fn().mockReturnValue(o) } as unknown as Api;
}

describe("PerformancePanel", () => {
  it("shows the figures, the three charts, the table and the orders", async () => {
    render(<PerformancePanel api={api(Promise.resolve(performance), Promise.resolve(orders))} agentId="a" onClose={() => {}} />);

    expect(await screen.findByText("Valor total")).toBeInTheDocument();
    expect(screen.getByText("+5,00", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("(+12,50 %)", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("-10,00 %")).toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByText(/Ver los mismos datos como tabla/)).toBeInTheDocument();
    const row = screen.getByText("US0378331005").closest("tr") as HTMLElement;
    expect(within(row).getByText("Compra")).toBeInTheDocument();
    expect(within(row).getByText("FILLED")).toBeInTheDocument();
    expect(screen.getByText(/estimación/)).toBeInTheDocument();
  });

  it("explains that there are no days yet instead of drawing empty charts", async () => {
    const empty: Performance = {
      ...performance,
      summary: { day: null, equity: null, profit: null, profitPct: null, cash: null, invested: null, fees: null, maxDrawdown: null },
      points: [],
    };
    render(<PerformancePanel api={api(Promise.resolve(empty), Promise.resolve([]))} agentId="a" onClose={() => {}} />);

    expect(await screen.findByText(/Todavía no hay ningún día registrado/)).toBeInTheDocument();
    expect(screen.queryAllByRole("img")).toHaveLength(0);
    expect(screen.getByText(/todavía no ha enviado ninguna orden/)).toBeInTheDocument();
  });

  it("shows the server's message when the agent cannot be read", async () => {
    render(<PerformancePanel api={api(Promise.reject(new ApiError(404, "unknown agent: a")), Promise.resolve([]))} agentId="a" onClose={() => {}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("unknown agent: a");
  });
});
