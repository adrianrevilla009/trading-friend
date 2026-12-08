package com.adrianrevilla.trading.application.read;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * How one agent is doing, for the screen's charts (ADR-0042). Every amount is in the base currency of the books.
 * {@code equity} is what the agent recorded at the close of each trading day. {@code cash}, {@code invested} and
 * {@code fees} are rebuilt from the fills and are an ESTIMATE: {@code cash = capital - bought + sold - fees} with the
 * agent's current capital (a capital step, a dividend or a rejected order the broker later filled are not reflected).
 * Fractions (profitPct, maxDrawdown) are 0.05 for 5 %.
 */
public record PerformanceView(String agentId, BigDecimal capital, Summary summary, List<Point> points) {
    /** The latest day of {@code points}; all null when the agent has not recorded a day yet. */
    public record Summary(LocalDate day, BigDecimal equity, BigDecimal profit, BigDecimal profitPct, BigDecimal cash,
                          BigDecimal invested, BigDecimal fees, BigDecimal maxDrawdown) {
    }

    /** One trading day: equity at its close and the totals of the fills up to and including that day. */
    public record Point(LocalDate day, BigDecimal equity, BigDecimal cash, BigDecimal invested, BigDecimal fees) {
    }
}
