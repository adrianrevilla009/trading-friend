import { useState } from "react";
import type { Api } from "../api";
import type { Agent, TaxReport } from "../types";

interface Props {
  api: Api;
  agents: Agent[];
}

const eur = (v: number) => v.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** CSV of the sales (a semicolon separates the fields and a comma the decimals, as a Spanish spreadsheet expects). */
export function csvOf(report: TaxReport): string {
  const head = ["fecha", "isin", "cantidad", "ingresos_eur", "coste_eur", "resultado_eur", "perdida_diferida_eur", "computable_eur", "provisional"];
  const rows = report.sales.map((s) =>
    [s.date, s.isin, s.quantity, s.proceedsEur, s.costBasisEur, s.gainLossEur, s.deferredLossEur, s.computableEur, s.provisional ? "si" : "no"]
      .map((v) => String(v).replace(".", ","))
      .join(";"),
  );
  return [head.join(";"), ...rows].join("\n");
}

/** The tax report of an agent for a year (ADR-0039). An aid to contrast with the broker statement, not a tax return. */
export function TaxPanel({ api, agents }: Props) {
  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [report, setReport] = useState<TaxReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      setReport(await api.taxReport(agentId, Number(year)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (report === null) {
      return;
    }
    const blob = new Blob([csvOf(report)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe-fiscal-${agentId}-${report.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (agents.length === 0) {
    return <p className="empty card">Todavía no hay agentes: el informe se calcula con las ventas de cada agente.</p>;
  }

  return (
    <section className="card" aria-label="Informe fiscal">
      <p className="muted">
        Ventas del año con el método FIFO y la regla de los dos meses, en euros con los tipos oficiales del BCE. Es una ayuda
        para contrastar con el extracto del bróker, no una declaración: debe revisarla un asesor.
      </p>
      <form
        className="row filters"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label>
          Agente
          <select value={agentId} onChange={(e) => setAgentId(e.target.value)}>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id}
              </option>
            ))}
          </select>
        </label>
        <label>
          Año
          <input type="number" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
        <button className="primary" type="submit" disabled={busy}>
          Calcular
        </button>
      </form>

      {error !== null && (
        <p className="banner" role="alert">
          {error}
        </p>
      )}
      {report !== null && (
        <>
          <dl className="stat-cards">
            <div className="stat">
              <dt>Resultado computable</dt>
              <dd>{eur(report.netComputableEur)} €</dd>
            </div>
            <div className="stat">
              <dt>Pérdidas diferidas</dt>
              <dd>{eur(report.totalDeferredEur)} €</dd>
              <small>regla de los dos meses</small>
            </div>
            <div className="stat">
              <dt>Ventas del año</dt>
              <dd>{report.sales.length}</dd>
            </div>
          </dl>
          <p className="muted">{report.notice}</p>
          {report.sales.length === 0 ? (
            <p className="empty">Este agente no ha vendido nada en {report.year}.</p>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Instrumento</th>
                    <th className="num">Cantidad</th>
                    <th className="num">Ingresos €</th>
                    <th className="num">Coste €</th>
                    <th className="num">Resultado €</th>
                    <th className="num">Computable €</th>
                    <th>Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {report.sales.map((s, i) => (
                    <tr key={`${s.date}-${s.isin}-${i}`}>
                      <td>{s.date}</td>
                      <td className="isins">{s.isin}</td>
                      <td className="num">{s.quantity}</td>
                      <td className="num">{eur(s.proceedsEur)}</td>
                      <td className="num">{eur(s.costBasisEur)}</td>
                      <td className="num">{eur(s.gainLossEur)}</td>
                      <td className="num">{eur(s.computableEur)}</td>
                      <td>{s.provisional ? "provisional" : s.deferredLossEur !== 0 ? "pérdida diferida" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="row">
                <button onClick={download}>Descargar CSV</button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
