package com.adrianrevilla.trading.application.service;

import com.adrianrevilla.trading.application.port.in.ManageAgents;
import com.adrianrevilla.trading.application.port.in.QueryAgentPerformance;
import com.adrianrevilla.trading.application.port.in.QueryAgents;
import com.adrianrevilla.trading.application.port.out.AgentPerformanceReadModel;
import com.adrianrevilla.trading.application.port.out.AgentPerformanceReadModel.DayFlow;
import com.adrianrevilla.trading.application.port.out.ArenaJournal;
import com.adrianrevilla.trading.application.read.AgentView;
import com.adrianrevilla.trading.application.read.OrderRowView;
import com.adrianrevilla.trading.application.read.PerformanceView;
import com.adrianrevilla.trading.application.read.PerformanceView.Point;
import com.adrianrevilla.trading.application.read.PerformanceView.Summary;
import java.math.BigDecimal;
import java.math.MathContext;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Builds the performance of an agent from its daily equity (the journal) and its fills (ADR-0042). Reads only. The
 * cash, invested and fee series are cumulative totals of the fills up to each recorded day; see {@link PerformanceView}.
 */
public class AgentPerformanceService implements QueryAgentPerformance {
    private static final MathContext MC = MathContext.DECIMAL64;
    static final int MAX_ORDERS = 500;

    private final QueryAgents agents;
    private final ArenaJournal journal;
    private final AgentPerformanceReadModel readModel;

    public AgentPerformanceService(QueryAgents agents, ArenaJournal journal, AgentPerformanceReadModel readModel) {
        this.agents = Objects.requireNonNull(agents, "agents");
        this.journal = Objects.requireNonNull(journal, "journal");
        this.readModel = Objects.requireNonNull(readModel, "readModel");
    }

    @Override
    public PerformanceView performance(String agentId) {
        AgentView agent = agents.find(agentId).orElseThrow(() -> new ManageAgents.AgentNotFoundException(agentId));
        BigDecimal capital = agent.capital();
        Map<LocalDate, BigDecimal> equity = new java.util.TreeMap<>(journal.equity(agentId));
        List<DayFlow> flows = readModel.flows(agentId);

        List<Point> points = new ArrayList<>();
        int next = 0;
        BigDecimal bought = BigDecimal.ZERO;
        BigDecimal sold = BigDecimal.ZERO;
        BigDecimal fees = BigDecimal.ZERO;
        for (Map.Entry<LocalDate, BigDecimal> e : equity.entrySet()) {
            while (next < flows.size() && !flows.get(next).day().isAfter(e.getKey())) {
                DayFlow f = flows.get(next++);
                bought = bought.add(f.bought());
                sold = sold.add(f.sold());
                fees = fees.add(f.fees());
            }
            points.add(new Point(e.getKey(), e.getValue(), capital.subtract(bought).add(sold).subtract(fees),
                    bought.subtract(sold), fees));
        }
        return new PerformanceView(agentId, capital, summary(capital, points), points);
    }

    @Override
    public List<OrderRowView> orders(String agentId, int limit) {
        agents.find(agentId).orElseThrow(() -> new ManageAgents.AgentNotFoundException(agentId));
        if (limit < 1 || limit > MAX_ORDERS) {
            throw new IllegalArgumentException("limit must be between 1 and " + MAX_ORDERS);
        }
        return readModel.orders(agentId, limit);
    }

    private static Summary summary(BigDecimal capital, List<Point> points) {
        if (points.isEmpty()) {
            return new Summary(null, null, null, null, null, null, null, null);
        }
        Point last = points.get(points.size() - 1);
        BigDecimal profit = last.equity().subtract(capital);
        return new Summary(last.day(), last.equity(), profit, profit.divide(capital, MC), last.cash(),
                last.invested(), last.fees(), maxDrawdown(points));
    }

    /** The deepest fall from a previous high, as a fraction (0 when the agent never fell). */
    private static BigDecimal maxDrawdown(List<Point> points) {
        BigDecimal peak = BigDecimal.ZERO;
        BigDecimal worst = BigDecimal.ZERO;
        for (Point p : points) {
            peak = peak.max(p.equity());
            if (peak.signum() > 0) {
                worst = worst.max(BigDecimal.ONE.subtract(p.equity().divide(peak, MC)));
            }
        }
        return worst;
    }
}
