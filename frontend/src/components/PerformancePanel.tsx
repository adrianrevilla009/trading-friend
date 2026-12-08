import { useEffect, useState } from "react";
import type { Api } from "../api";
import type { OrderRow, Performance } from "../types";
import { LineChart } from "./LineChart";

interface Props {
  api: Api;
  agentId: string;
  onClose: () => void;
}

const money = (v: number | null) =>
  v === null ? "—" : v.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const axis = (v: number) => v.toLocaleString("es-ES", { maximumFractionDigits: 2 });
const signed = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${money(v)}`);
const percent = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${money(v * 100)} %`);

/** How one agent is doing: figures, three charts, the same numbers as a table and its orders (ADR-0042). Reads only. */
export function PerformancePanel({ api, agentId, onClose }: Props) {
  const [performance, setPerformance] = useState<Performance | null>(null);
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.performance(agentId), api.orders(agentId, 100)]).then(
      ([p, o]) => {
        if (!cancelled) {
          setPerformance(p);
          setOrders(o);
        }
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
  }, [api, agentId]);

  const s = performance?.summary;
  const points = performance?.points ?? [];
  const days = points.map((p) => p.day);

  return (
    <section className="card" aria-label={`Rendimiento de ${agentId}`}>
      <div className="row between">
        <h2>Rendimiento de {agentId}</h2>
        <button onClick={onClose}>Cerrar</button>
      </div>
      {error !== null && (
        <p className="banner" role="alert">
          {error}
        </p>
      )}
      {error === null && performance === null && <p className="empty">Cargando…</p>}
      {performance !== null && (
        <>
          <p className="muted">
            Importes en la moneda de la cuenta. El valor del agente es el que se guardó al cierre de cada día. Efectivo,
            invertido y comisiones son una <strong>estimación</strong> a partir de las órdenes ejecutadas (no cuentan
            dividendos ni cambios de capital).
          </p>
          {points.length === 0 ? (
            <p className="empty">
              Todavía no hay ningún día registrado. El agente opera desde su primer ciclo (22:30) y el valor se guarda al
              cierre de ese día.
            </p>
          ) : (
            <>
              <dl className="kpis">
                <div>
                  <dt>Valor total</dt>
                  <dd>{money(s?.equity ?? null)}</dd>
                  <small>capital {money(performance.capital)}</small>
                </div>
                <div>
                  <dt>Ganancia</dt>
                  <dd>
                    {signed(s?.profit ?? null)} <small>({percent(s?.profitPct ?? null)})</small>
                  </dd>
                </div>
                <div>
                  <dt>Efectivo disponible</dt>
                  <dd>{money(s?.cash ?? null)}</dd>
                </div>
                <div>
                  <dt>Invertido</dt>
                  <dd>{money(s?.invested ?? null)}</dd>
                </div>
                <div>
                  <dt>Comisiones pagadas</dt>
                  <dd>{money(s?.fees ?? null)}</dd>
                </div>
                <div>
                  <dt>Caída máxima</dt>
                  <dd>{percent(s?.maxDrawdown === null || s?.maxDrawdown === undefined ? null : -s.maxDrawdown)}</dd>
                </div>
              </dl>

              <div className="charts">
                <LineChart
                  title="Valor del agente"
                  days={days}
                  format={axis}
                  series={[{ name: "Valor total", color: "--series-1", values: points.map((p) => p.equity) }]}
                  reference={{ label: "capital", value: performance.capital }}
                />
                <LineChart
                  title="Efectivo e invertido"
                  days={days}
                  format={axis}
                  series={[
                    { name: "Invertido", color: "--series-1", values: points.map((p) => p.invested) },
                    { name: "Efectivo", color: "--series-2", values: points.map((p) => p.cash) },
                  ]}
                />
                <LineChart
                  title="Comisiones acumuladas"
                  days={days}
                  format={axis}
                  series={[{ name: "Comisiones", color: "--series-3", values: points.map((p) => p.fees) }]}
                />
              </div>

              <details>
                <summary>Ver los mismos datos como tabla</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Día</th>
                      <th className="num">Valor</th>
                      <th className="num">Efectivo</th>
                      <th className="num">Invertido</th>
                      <th className="num">Comisiones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...points].reverse().map((p) => (
                      <tr key={p.day}>
                        <td>{p.day}</td>
                        <td className="num">{money(p.equity)}</td>
                        <td className="num">{money(p.cash)}</td>
                        <td className="num">{money(p.invested)}</td>
                        <td className="num">{money(p.fees)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}

          <h3>Órdenes</h3>
          {orders !== null && orders.length === 0 ? (
            <p className="empty">Este agente todavía no ha enviado ninguna orden.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Instrumento</th>
                  <th>Lado</th>
                  <th className="num">Importe</th>
                  <th>Estado</th>
                  <th>Nota</th>
                </tr>
              </thead>
              <tbody>
                {(orders ?? []).map((o) => (
                  <tr key={o.id}>
                    <td>{o.createdAt.replace("T", " ").slice(0, 16)}</td>
                    <td className="isins">{o.isin}</td>
                    <td>{o.side === "BUY" ? "Compra" : "Venta"}</td>
                    <td className="num">{money(o.amount)}</td>
                    <td>{o.state}</td>
                    <td>{o.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
