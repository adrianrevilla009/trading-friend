import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import type { Api } from "../api";
import type { Agent, TaxReport } from "../types";
import { TaxPanel, csvOf } from "./TaxPanel";

const agent: Agent = { id: "a", strategyId: "trend", params: {}, universe: [], capital: 40, steps: [], mode: "DEMO", state: "ACTIVE" };
const report: TaxReport = {
  year: 2026,
  notice: "aviso de prueba",
  netComputableEur: 1.5,
  totalDeferredEur: 0,
  sales: [
    { date: "2026-12-02", isin: "IE00B4L5Y983", quantity: 1.5, proceedsEur: 10, costBasisEur: 8.5, gainLossEur: 1.5, deferredLossEur: 0, computableEur: 1.5, provisional: true },
  ],
};

describe("csvOf", () => {
  it("separates fields with a semicolon and decimals with a comma", () => {
    const lines = csvOf(report).split("\n");
    expect(lines[0]).toBe("fecha;isin;cantidad;ingresos_eur;coste_eur;resultado_eur;perdida_diferida_eur;computable_eur;provisional");
    expect(lines[1]).toBe("2026-12-02;IE00B4L5Y983;1,5;10;8,5;1,5;0;1,5;si");
  });
});

describe("TaxPanel", () => {
  it("asks for the report of the chosen agent and year and shows the sales", async () => {
    const taxReport = vi.fn().mockResolvedValue(report);
    render(<TaxPanel api={{ taxReport } as unknown as Api} agents={[agent]} />);
    const user = userEvent.setup();
    await user.clear(screen.getByLabelText("Año"));
    await user.type(screen.getByLabelText("Año"), "2026");
    await user.click(screen.getByRole("button", { name: "Calcular" }));

    expect(taxReport).toHaveBeenCalledWith("a", 2026);
    expect(await screen.findByText("aviso de prueba")).toBeInTheDocument();
    expect(screen.getByText("IE00B4L5Y983")).toBeInTheDocument();
    expect(screen.getByText("provisional")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descargar CSV" })).toBeInTheDocument();
  });

  it("shows the reason when the report cannot be computed", async () => {
    const taxReport = vi.fn().mockRejectedValue(new ApiError(409, "no ECB rate for 2025-03-01"));
    render(<TaxPanel api={{ taxReport } as unknown as Api} agents={[agent]} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Calcular" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no ECB rate for 2025-03-01");
  });

  it("says there is nothing to report when the agent did not sell", async () => {
    const taxReport = vi.fn().mockResolvedValue({ ...report, sales: [] });
    render(<TaxPanel api={{ taxReport } as unknown as Api} agents={[agent]} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Calcular" }));
    expect(await screen.findByText(/no ha vendido nada/)).toBeInTheDocument();
  });

  it("explains that there are no agents", () => {
    render(<TaxPanel api={{} as unknown as Api} agents={[]} />);
    expect(screen.getByText(/Todavía no hay agentes/)).toBeInTheDocument();
  });
});
