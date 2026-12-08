import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LineChart, niceTicks } from "./LineChart";

const days = ["2026-12-01", "2026-12-02", "2026-12-03"];
const fmt = (v: number) => v.toFixed(0);

describe("niceTicks", () => {
  it("returns round values that cover the range", () => {
    const t = niceTicks(37, 52);
    expect(t[0]).toBeLessThanOrEqual(37);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(52);
    expect(t.every((v) => v % 5 === 0)).toBe(true);
  });

  it("copes with a flat series", () => {
    const t = niceTicks(40, 40);
    expect(t.length).toBeGreaterThan(1);
    expect(t[0]).toBeLessThan(40);
  });
});

describe("LineChart", () => {
  it("describes the chart for screen readers and shows no legend for one series", () => {
    render(<LineChart title="Valor" days={days} format={fmt} series={[{ name: "Valor total", color: "--series-1", values: [40, 42, 41] }]} />);
    expect(screen.getByRole("img", { name: /Valor: Valor total 41 el 2026-12-03/ })).toBeInTheDocument();
    expect(screen.queryByLabelText("Leyenda de Valor")).toBeNull();
  });

  it("shows a legend with two series", () => {
    render(
      <LineChart
        title="Efectivo e invertido"
        days={days}
        format={fmt}
        series={[
          { name: "Invertido", color: "--series-1", values: [10, 10, 5] },
          { name: "Efectivo", color: "--series-2", values: [30, 30, 35] },
        ]}
      />,
    );
    const legend = screen.getByLabelText("Leyenda de Efectivo e invertido");
    expect(legend).toHaveTextContent("Invertido");
    expect(legend).toHaveTextContent("Efectivo");
  });

  it("shows the values of the hovered day and hides them when the pointer leaves", () => {
    const { container } = render(
      <LineChart title="Valor" days={days} format={fmt} series={[{ name: "Valor total", color: "--series-1", values: [40, 42, 41] }]} />,
    );
    const hit = container.querySelector("rect.hit") as SVGRectElement;
    hit.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 220, right: 640, bottom: 220, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.mouseMove(hit, { clientX: 640 / 2 });
    expect(screen.getByRole("status")).toHaveTextContent("2026-12-02");
    expect(screen.getByRole("status")).toHaveTextContent("Valor total: 42");
    fireEvent.mouseLeave(container.querySelector("svg") as SVGSVGElement);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("draws the end dot of a single day without a line", () => {
    const { container } = render(
      <LineChart title="Valor" days={["2026-12-01"]} format={fmt} series={[{ name: "Valor total", color: "--series-1", values: [40] }]} />,
    );
    expect(container.querySelector("path.line")).toBeNull();
    expect(container.querySelectorAll("circle.dot")).toHaveLength(1);
  });
});
