import { useEffect, useState } from "react";
import type { Api } from "../api";
import type { Agent, BotStatus, OrderRow, Performance } from "../types";
import { LineChart } from "./LineChart";
import type { ChartSeries } from "./LineChart";
import { Sparkline } from "./Sparkline";

interface Props {
  api: Api;
  agents: Agent[];
  status: BotStatus | null;
  onOpenAgent: (id: string) => void;
  onCreate: () => void;
}

const money = (v: number | null) =>
  v === null ? "—" : v.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const axis = (v: number) => v.toLocaleString("es-ES", { maximumFractionDigits: 2 });
const signed = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${money(v)}`);
const percent = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${money(v * 100)} %`);

/** The same colour for an agent on every chart: its position among the agent ids, never its rank by profit. */
const slot = (index: number) => `--series-${(index % 8) + 1}`;

type Check = { label: string; value: string; level: "ok" | "warn" | "bad"; detail?: string };

/** What the bot reports about itself, as checks with a level; the level always has a word and an icon, not only a colour. */
export function checksOf(s: BotStatus): Check[] {
  const checks: Check[] = [
    s.killSwitchActive
      ? { label: "Interruptor de emergencia", value: "ACTIVO", level: "bad", detail: s.killSwitchReason ?? "sin motivo" }
      : { label: "Interruptor de emergencia", value: "Apagado", level: "ok" },
    { label: "Última barra de datos", value: s.lastBarDate ?? "ninguna", level: s.lastBarDate === null ? "warn" : "ok" },
    { label: "Último ciclo de agentes", value: s.lastTradingDay ?? "todavía ninguno", level: "ok" },
    { label: "Órdenes abiertas", value: String(s.openOrders), level: "ok" },
    {
      label: "Órdenes de resultado desconocido",
      value: String(s.staleUnknownOrders),
      level: s.staleUnknownOrders > 0 ? "bad" : "ok",
    },
    { label: "Días atascados o fallidos", value: String(s.stuckTradingDays + s.failedTradingDays), level: s.stuckTradingDays + s.failedTradingDays > 0 ? "bad" : "ok" },
    { label: "Incidencias de datos (30 días)", value: String(s.criticalIssues30d), level: s.criticalIssues30d > 0 ? "warn" : "ok" },
  ];
  return checks;
}

const LEVEL_TEXT = { ok: "Bien", warn: "Revisar", bad: "Atención" } as const;
const LEVEL_ICON = { ok: "✓", warn: "!", bad: "✕" } as const;

interface Loaded {
  performances: Map<string, Performance>;
  orders: (OrderRow & { agentId: string })[];
}

/** The home screen: totals of all the agents, a comparison chart, one card per agent, the bot's checks and the latest orders. */
export function DashboardPage({ api, agents, status, onOpenAgent, onCreate }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ids = agents.map((a) => a.id).join(",");

  useEffect(() => {
    let cancelled = false;
    setLoaded(null);
    Promise.all(
      agents.map(async (a) => ({
        id: a.id,
        performance: await api.performance(a.id),
        orders: await api.orders(a.id, 5),
      })),
    ).then(
      (all) => {
        if (cancelled) {
          return;
        }
        setLoaded({
          performances: new Map(all.map((x) => [x.id, x.performance])),
          orders: all
            .flatMap((x) => x.orders.map((o) => ({ ...o, agentId: x.id })))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 8),
        });
      },
      (e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Error desconocido");
        }
      },
    );
    return () => {
      cancelled = true;
    };
    // agents is read through ids: a new array with the same agents must not reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ids]);

  const sorted = [...agents].sort((a, b) => a.id.localeCompare(b.id));
  const withData = sorted.filter((a) => (loaded?.performances.get(a.id)?.points.length ?? 0) > 0);
  const totalEquity = withData.reduce((sum, a) => sum + (loaded?.performances.get(a.id)?.summary.equity ?? 0), 0);
  const totalCapital = withData.reduce((sum, a) => sum + a.capital, 0);
  const totalFees = withData.reduce((sum, a) => sum + (loaded?.performances.get(a.id)?.summary.fees ?? 0), 0);
  const profit = totalEquity - totalCapital;
  const active = agents.filter((a) => a.state === "ACTIVE").length;

  const days = [...new Set(withData.flatMap((a) => loaded?.performances.get(a.id)?.points.map((p) => p.day) ?? []))].sort();
  const series: ChartSeries[] = withData.slice(0, 8).map((a) => {
    const byDay = new Map(loaded?.performances.get(a.id)?.points.map((p) => [p.day, p.equity]));
    let last = a.capital;
    return {
      name: a.id,
      color: slot(sorted.indexOf(a)),
      values: days.map((d) => {
        last = byDay.get(d) ?? last;
        return last;
      }),
    };
  });

  if (agents.length === 0) {
    return (
      <section className="card hero-empty">
        <h2>Todavía no hay agentes</h2>
        <p className="muted">Crea el primero para que empiece a operar en la cuenta demo desde el siguiente ciclo (22:30).</p>
        <button className="primary" onClick={onCreate}>
          Crear agente
        </button>
      </section>
    );
  }

  return (
    <>
      {error !== null && (
        <p className="banner" role="alert">
          {error}
        </p>
      )}
      <dl className="stat-cards">
        <div className="stat">
          <dt>Valor total</dt>
          <dd>{loaded === null ? "…" : withData.length === 0 ? "—" : money(totalEquity)}</dd>
          <small>{withData.length === 0 ? "sin días registrados aún" : `capital ${money(totalCapital)}`}</small>
        </div>
        <div className="stat">
          <dt>Ganancia</dt>
          <dd className={profit > 0 ? "gain" : profit < 0 ? "loss" : ""}>
            {withData.length === 0 ? "—" : signed(profit)}
          </dd>
          <small>{withData.length === 0 || totalCapital === 0 ? " " : percent(profit / totalCapital)}</small>
        </div>
        <div className="stat">
          <dt>Comisiones pagadas</dt>
          <dd>{withData.length === 0 ? "—" : money(totalFees)}</dd>
          <small>estimación</small>
        </div>
        <div className="stat">
          <dt>Agentes activos</dt>
          <dd>
            {active} <small>de {agents.length}</small>
          </dd>
          <small>modo demo</small>
        </div>
      </dl>

      <div className="grid-2">
        <section className="card">
          <h2>Valor por agente</h2>
          {series.length === 0 ? (
            <p className="empty">
              Todavía no hay ningún día registrado. Los agentes guardan su valor al cierre de su primer ciclo (22:30).
            </p>
          ) : (
            <LineChart title="Valor al cierre de cada día" days={days} format={axis} series={series} />
          )}
        </section>
        <section className="card">
          <h2>Estado del bot</h2>
          {status === null ? (
            <p className="empty">No se pudo leer el estado del bot.</p>
          ) : (
            <ul className="checks" aria-label="Estado del bot">
              {checksOf(status).map((c) => (
                <li key={c.label}>
                  <span className={`level ${c.level}`} title={LEVEL_TEXT[c.level]}>
                    <span aria-hidden="true">{LEVEL_ICON[c.level]}</span>
                    <span className="sr-only">{LEVEL_TEXT[c.level]}: </span>
                  </span>
                  <span className="check-label">{c.label}</span>
                  <strong>{c.value}</strong>
                  {c.detail !== undefined && <small className="muted"> ({c.detail})</small>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <h2 className="section-title">Agentes</h2>
      <div className="agent-cards">
        {sorted.map((a, i) => {
          const perf = loaded?.performances.get(a.id);
          const has = (perf?.points.length ?? 0) > 0;
          return (
            <article className="agent-card" key={a.id}>
              <header>
                <strong>{a.id}</strong>
                <span className={a.state === "ACTIVE" ? "pill ok" : "pill off"}>{a.state === "ACTIVE" ? "Activo" : "Parado"}</span>
              </header>
              <p className="muted">{a.strategyId} · {a.universe.length} instrumento{a.universe.length === 1 ? "" : "s"}</p>
              <div className="agent-figures">
                <div>
                  <span className="big">{has ? money(perf?.summary.equity ?? null) : money(a.capital)}</span>
                  <small>{has ? "valor actual" : "capital inicial"}</small>
                </div>
                <div className={(perf?.summary.profit ?? 0) > 0 ? "gain" : (perf?.summary.profit ?? 0) < 0 ? "loss" : ""}>
                  <span className="big">{has ? percent(perf?.summary.profitPct ?? null) : "—"}</span>
                  <small>rendimiento</small>
                </div>
              </div>
              <Sparkline values={perf?.points.map((p) => p.equity) ?? []} color={slot(i)} label={`Evolución de ${a.id}`} />
              <button onClick={() => onOpenAgent(a.id)} aria-label={`Ver rendimiento de ${a.id}`}>
                Ver rendimiento
              </button>
            </article>
          );
        })}
      </div>

      <section className="card">
        <h2>Últimas órdenes</h2>
        {loaded !== null && loaded.orders.length === 0 ? (
          <p className="empty">Todavía no se ha enviado ninguna orden.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Agente</th>
                <th>Instrumento</th>
                <th>Lado</th>
                <th className="num">Importe</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {(loaded?.orders ?? []).map((o) => (
                <tr key={o.id}>
                  <td>{o.createdAt.replace("T", " ").slice(0, 16)}</td>
                  <td>{o.agentId}</td>
                  <td className="isins">{o.isin}</td>
                  <td>{o.side === "BUY" ? "Compra" : "Venta"}</td>
                  <td className="num">{money(o.amount)}</td>
                  <td>{o.state}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
