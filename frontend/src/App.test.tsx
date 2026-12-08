import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { ApiError } from "./api";
import type { Api } from "./api";
import type { Agent } from "./types";

const trendAgent: Agent = {
  id: "trend-a",
  strategyId: "trend",
  params: { window: 100, band: 0.01 },
  universe: ["IE00B4L5Y983"],
  capital: 40,
  steps: [],
  mode: "DEMO",
  state: "ACTIVE",
};

const DEMO_OFF = { mode: "DEMO", available: ["DEMO"], prodEnabled: false, lockedUntil: null, confirmPhrase: "SWITCH TO PROD" };

function fakeApi(agents: Agent[] = [trendAgent]): { api: Api; mocks: Record<string, ReturnType<typeof vi.fn>> } {
  const mocks = {
    system: vi.fn().mockResolvedValue(DEMO_OFF),
    setMode: vi.fn().mockRejectedValue(new ApiError(409, "PROD is not available yet")),
    strategies: vi.fn().mockResolvedValue([
      { id: "buy-and-hold", name: "Buy and hold", description: "d", params: [] },
      { id: "trend", name: "Trend", description: "t", params: [{ name: "window", description: "Días", defaultValue: 200, min: 20, max: 400, integer: true }] },
    ]),
    instruments: vi.fn().mockResolvedValue(["IE00B4L5Y983", "IE00B5BMR087"]),
    catalog: vi.fn().mockResolvedValue([
      { isin: "US67066G1040", exchange: "NASDAQ", currency: "USD", type: "STOCK", name: "NVIDIA", sector: "Technology", dataTicker: "NVDA", brokerId: null, active: true, tradable: false },
    ]),
    addInstrument: vi.fn().mockResolvedValue({}),
    updateInstrument: vi.fn().mockResolvedValue({}),
    instrumentAudit: vi.fn().mockResolvedValue([{ isin: "US67066G1040", actor: "api:ui", field: "created", oldValue: null, newValue: "NVDA" }]),
    limits: vi.fn().mockResolvedValue({
      minimumCapital: 40,
      minOrderAmount: 10,
      maxWeightPerAsset: 0.25,
      maxCapitalPerAgent: 1000,
      maxGrowthFactor: 2,
      minDaysBetweenSteps: 90,
    }),
    agents: vi.fn().mockResolvedValue(agents),
    createAgent: vi.fn().mockResolvedValue(trendAgent),
    updateAgent: vi.fn().mockResolvedValue(trendAgent),
    stopAgent: vi.fn().mockResolvedValue({ ...trendAgent, state: "STOPPED" }),
    resumeAgent: vi.fn().mockResolvedValue(trendAgent),
    escalateAgent: vi.fn().mockResolvedValue({ ...trendAgent, capital: 80, steps: [] }),
    status: vi.fn().mockResolvedValue({
      takenAt: "2026-12-08T10:00:00Z",
      killSwitchActive: false,
      killSwitchReason: null,
      killSwitchChangedAt: null,
      lastBarDate: "2026-12-08",
      lastTradingDay: "2026-12-07",
      lastArenaDay: null,
      openOrders: 0,
      staleUnknownOrders: 0,
      stuckTradingDays: 0,
      failedTradingDays: 0,
      criticalIssues30d: 3,
    }),
    taxReport: vi.fn().mockResolvedValue({ year: 2026, notice: "aviso", netComputableEur: 1.5, totalDeferredEur: 0, sales: [] }),
    performance: vi.fn().mockResolvedValue({
      agentId: "trend-a",
      capital: 40,
      summary: { day: "2026-12-02", equity: 41, profit: 1, profitPct: 0.025, cash: 29, invested: 10, fees: 1, maxDrawdown: 0 },
      points: [
        { day: "2026-12-01", equity: 40, cash: 29, invested: 10, fees: 1 },
        { day: "2026-12-02", equity: 41, cash: 29, invested: 10, fees: 1 },
      ],
    }),
    orders: vi.fn().mockResolvedValue([]),
    audit: vi.fn().mockResolvedValue([{ agentId: "trend-a", actor: "api:ui", field: "created", oldValue: null, newValue: "trend" }]),
  };
  return { api: mocks as unknown as Api, mocks };
}

beforeEach(() => {
  sessionStorage.clear();
});

/** The home page is the dashboard; most of these tests are about the agents page. */
async function renderAgents(api: Api) {
  const result = render(<App api={api} />);
  await userEvent.setup().click(await screen.findByRole("button", { name: "Agentes" }));
  return result;
}

describe("App", () => {
  it("asks for the token first and keeps it only in the session", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: "Agentes de trading" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Token"), "0123456789abcdef");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(sessionStorage.getItem("agents-api-token")).toBe("0123456789abcdef");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No se puede conectar"));
    vi.unstubAllGlobals();
  });

  it("goes back to the token screen when the backend answers 401", async () => {
    sessionStorage.setItem("agents-api-token", "wrong-token-123456");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => Promise.resolve(new Response('{"error":"unauthorized"}', { status: 401 }))),
    );

    render(<App />);

    await waitFor(() => expect(screen.getByLabelText("Token")).toBeInTheDocument());
    expect(screen.getByRole("alert")).toHaveTextContent("Token incorrecto");
    expect(sessionStorage.getItem("agents-api-token")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("opens on the dashboard and moves between the pages with the side navigation", async () => {
    const { api, mocks } = fakeApi();
    const user = userEvent.setup();
    render(<App api={api} />);

    expect(await screen.findByRole("heading", { name: "Panel" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Estado del bot" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Panel" })).toHaveAttribute("aria-current", "page");
    expect(mocks.status).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Informe fiscal" }));
    expect(await screen.findByRole("heading", { name: "Informe fiscal" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Calcular" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Catálogo" }));
    expect(await screen.findByRole("heading", { name: "Catálogo" })).toBeInTheDocument();
  });

  it("still works when the server does not offer the status", async () => {
    const { api, mocks } = fakeApi();
    mocks["status"]?.mockRejectedValue(new ApiError(404, "not found"));
    render(<App api={api} />);
    expect(await screen.findByText(/No se pudo leer el estado del bot/)).toBeInTheDocument();
  });

  it("lists the agents with their state", async () => {
    const { api } = fakeApi([trendAgent, { ...trendAgent, id: "hold-b", strategyId: "buy-and-hold", state: "STOPPED" }]);
    await renderAgents(api);

    expect(await screen.findByText("trend-a")).toBeInTheDocument();
    const stoppedRow = screen.getByText("hold-b").closest("tr") as HTMLElement;
    expect(within(stoppedRow).getByText("Parado")).toBeInTheDocument();
    expect(within(stoppedRow).getByRole("button", { name: "Reanudar hold-b" })).toBeInTheDocument();
  });

  it("shows a friendly message when there are no agents", async () => {
    await renderAgents(fakeApi([]).api);
    expect(await screen.findByText(/Todavía no hay agentes/)).toBeInTheDocument();
  });

  it("shows the performance of an agent and goes back to the list", async () => {
    const { api, mocks } = fakeApi();
    const user = userEvent.setup();
    await renderAgents(api);

    await user.click(await screen.findByRole("button", { name: "Rendimiento de trend-a" }));

    expect(await screen.findByRole("heading", { name: "Rendimiento de trend-a" })).toBeInTheDocument();
    expect(mocks.performance).toHaveBeenCalledWith("trend-a");
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(await screen.findByRole("heading", { name: "Agentes" })).toBeInTheDocument();
  });

  it("stops an agent and reloads the list", async () => {
    const { api, mocks } = fakeApi();
    const user = userEvent.setup();
    await renderAgents(api);

    await user.click(await screen.findByRole("button", { name: "Parar trend-a" }));

    expect(mocks.stopAgent).toHaveBeenCalledWith("trend-a");
    await waitFor(() => expect(mocks.agents).toHaveBeenCalledTimes(2));
  });

  it("creates an agent from the form, goes back to the list and reloads", async () => {
    const { api, mocks } = fakeApi([]);
    const user = userEvent.setup();
    await renderAgents(api);

    await user.click(await screen.findByRole("button", { name: "Crear agente" }));
    await user.type(screen.getByLabelText("Identificador"), "hold-a");
    await user.selectOptions(screen.getByLabelText("Estrategia"), "buy-and-hold");
    await user.click(screen.getByLabelText("IE00B4L5Y983"));
    await user.click(screen.getByRole("button", { name: "Crear agente", description: "" }));

    await waitFor(() =>
      expect(mocks.createAgent).toHaveBeenCalledWith({
        id: "hold-a",
        strategyId: "buy-and-hold",
        params: {},
        universe: ["IE00B4L5Y983"],
        capital: 40,
        steps: [],
      }),
    );
    expect(await screen.findByText(/Todavía no hay agentes/)).toBeInTheDocument();
    expect(mocks.agents).toHaveBeenCalledTimes(2);
  });

  it("shows the error of the server and stays on the form when creating fails", async () => {
    const { api, mocks } = fakeApi([]);
    mocks.createAgent!.mockRejectedValue(new ApiError(409, "agent already exists: hold-a"));
    const user = userEvent.setup();
    await renderAgents(api);

    await user.click(await screen.findByRole("button", { name: "Crear agente" }));
    await user.type(screen.getByLabelText("Identificador"), "hold-a");
    await user.selectOptions(screen.getByLabelText("Estrategia"), "buy-and-hold");
    await user.click(screen.getByLabelText("IE00B4L5Y983"));
    await user.click(screen.getByRole("button", { name: "Crear agente", description: "" }));

    expect(await screen.findByText("agent already exists: hold-a")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Crear agente" })).toBeInTheDocument();
  });

  it("opens the history of an agent", async () => {
    const { api, mocks } = fakeApi();
    const user = userEvent.setup();
    await renderAgents(api);

    await user.click(await screen.findByRole("button", { name: "Historial de trend-a" }));

    expect(mocks.audit).toHaveBeenCalledWith("trend-a");
    expect(await screen.findByRole("heading", { name: "Historial de trend-a" })).toBeInTheDocument();
    expect(screen.getByText("created")).toBeInTheDocument();
  });

  it("shows a loud banner and a way back when the system is in PROD", async () => {
    const { api, mocks } = fakeApi();
    mocks.system!.mockResolvedValue({ ...DEMO_OFF, mode: "PROD", available: ["DEMO", "PROD"], prodEnabled: true });
    mocks.setMode!.mockResolvedValue(DEMO_OFF);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<App api={api} />);

    expect(await screen.findByRole("status")).toHaveTextContent("MODO PROD ACTIVO");
    expect(screen.queryByRole("button", { name: "Cambiar a PROD…" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Volver a DEMO" }));
    expect(mocks.setMode).toHaveBeenCalledWith("DEMO");
  });

  it("opens the PROD dialog only when the flag is on, and a lockout disables it", async () => {
    const { api, mocks } = fakeApi();
    mocks.system!.mockResolvedValue({ ...DEMO_OFF, available: ["DEMO", "PROD"], prodEnabled: true });
    const user = userEvent.setup();
    const { unmount } = render(<App api={api} />);
    await user.click(await screen.findByRole("button", { name: "Cambiar a PROD…" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    unmount();

    mocks.system!.mockResolvedValue({ ...DEMO_OFF, prodEnabled: true, lockedUntil: "2026-12-01T10:15:00Z" });
    render(<App api={api} />);
    expect(await screen.findByRole("button", { name: "Cambiar a PROD…" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("bloqueado");
  });

  it("asks before escalating, sends it once confirmed and shows the reason when the server says it is not due", async () => {
    const withSteps: Agent = { ...trendAgent, steps: [{ afterDays: 90, capital: 80 }] };
    const { api, mocks } = fakeApi([withSteps]);
    mocks.escalateAgent!.mockRejectedValueOnce(new ApiError(409, "the next step is due after 90 days and agent trend-a has 3 so far"));
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
    const user = userEvent.setup();
    await renderAgents(api);

    await user.click(await screen.findByRole("button", { name: "Subir de paso trend-a" }));
    expect(mocks.escalateAgent).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Subir de paso trend-a" }));
    expect(confirm).toHaveBeenLastCalledWith("¿Subir el capital de trend-a de 40 a 80?");
    expect(mocks.escalateAgent).toHaveBeenCalledWith("trend-a");
    expect(await screen.findByRole("alert")).toHaveTextContent("due after 90 days");
    confirm.mockRestore();
  });

  it("offers no way to PROD while the feature flag is off", async () => {
    const { api } = fakeApi();
    render(<App api={api} />);

    expect(await screen.findByText("DEMO")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cambiar a PROD…" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("opens the catalogue, deactivates an instrument and shows the history", async () => {
    const { api, mocks } = fakeApi();
    const user = userEvent.setup();
    render(<App api={api} />);
    await user.click(await screen.findByRole("button", { name: "Catálogo" }));
    expect(screen.getByRole("region", { name: "Catálogo de instrumentos" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Desactivar US67066G1040" }));
    expect(mocks.updateInstrument).toHaveBeenCalledWith("US67066G1040", { active: false });

    await user.click(screen.getByRole("button", { name: "Historial de US67066G1040" }));
    expect(await screen.findByRole("region", { name: "Historial de US67066G1040" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.getByRole("region", { name: "Catálogo de instrumentos" })).toBeInTheDocument();
  });

  it("shows the server's reason when the catalogue refuses a change", async () => {
    const { api, mocks } = fakeApi();
    mocks.updateInstrument!.mockRejectedValue(new ApiError(409, "instrument US67066G1040 is in the universe of agent(s) trend-a"));
    const user = userEvent.setup();
    render(<App api={api} />);
    await user.click(await screen.findByRole("button", { name: "Catálogo" }));
    await user.click(screen.getByRole("button", { name: "Desactivar US67066G1040" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("is in the universe of agent(s) trend-a");
  });
});
