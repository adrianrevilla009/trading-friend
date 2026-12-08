package com.adrianrevilla.trading.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.adrianrevilla.trading.application.port.in.ManageAgents;
import com.adrianrevilla.trading.application.port.in.QueryAgents;
import com.adrianrevilla.trading.application.port.out.AgentPerformanceReadModel;
import com.adrianrevilla.trading.application.port.out.AgentPerformanceReadModel.DayFlow;
import com.adrianrevilla.trading.application.port.out.ArenaJournal;
import com.adrianrevilla.trading.application.read.AgentView;
import com.adrianrevilla.trading.application.read.AuditView;
import com.adrianrevilla.trading.application.read.LimitsView;
import com.adrianrevilla.trading.application.read.OrderRowView;
import com.adrianrevilla.trading.application.read.PerformanceView;
import com.adrianrevilla.trading.application.read.StrategyView;
import com.adrianrevilla.trading.arena.domain.DayReport;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;

class AgentPerformanceServiceTest {
    private static final LocalDate D1 = LocalDate.parse("2026-12-01");
    private static final LocalDate D2 = LocalDate.parse("2026-12-02");
    private static final LocalDate D3 = LocalDate.parse("2026-12-03");

    private static BigDecimal n(String v) {
        return new BigDecimal(v);
    }

    private final TreeMap<LocalDate, BigDecimal> equity = new TreeMap<>();
    private List<DayFlow> flows = List.of();

    private AgentPerformanceService service(boolean agentExists) {
        QueryAgents agents = new QueryAgents() {
            @Override
            public List<AgentView> list() {
                throw new UnsupportedOperationException();
            }

            @Override
            public Optional<AgentView> find(String id) {
                return agentExists && id.equals("a") ? Optional.of(new AgentView("a", "trend", Map.of(),
                        List.of("IE00B4L5Y983"), n("40"), List.of(), "DEMO", "ACTIVE")) : Optional.empty();
            }

            @Override
            public List<AuditView> audit(String id) {
                throw new UnsupportedOperationException();
            }

            @Override
            public List<StrategyView> strategies() {
                throw new UnsupportedOperationException();
            }

            @Override
            public LimitsView limits() {
                throw new UnsupportedOperationException();
            }

            @Override
            public List<String> instruments() {
                throw new UnsupportedOperationException();
            }
        };
        ArenaJournal journal = new ArenaJournal() {
            @Override
            public void record(DayReport report) {
                throw new UnsupportedOperationException();
            }

            @Override
            public Map<LocalDate, BigDecimal> equity(String agentId) {
                return equity;
            }

            @Override
            public String lastStatus(String agentId) {
                return null;
            }
        };
        AgentPerformanceReadModel model = new AgentPerformanceReadModel() {
            @Override
            public List<DayFlow> flows(String agentId) {
                return flows;
            }

            @Override
            public List<OrderRowView> orders(String agentId, int limit) {
                return List.of();
            }
        };
        return new AgentPerformanceService(agents, journal, model);
    }

    @Test
    void anAgentWithoutRecordedDaysHasEmptyPointsAndNoSummary() {
        PerformanceView v = service(true).performance("a");
        assertThat(v.points()).isEmpty();
        assertThat(v.summary().equity()).isNull();
        assertThat(v.capital()).isEqualByComparingTo("40");
    }

    @Test
    void cashInvestedAndFeesAreCumulativeTotalsOfTheFillsUpToEachDay() {
        equity.put(D1, n("40"));
        equity.put(D2, n("41"));
        equity.put(D3, n("39"));
        flows = List.of(new DayFlow(D1, n("10"), n("0"), n("1")), new DayFlow(D3, n("0"), n("5"), n("1")));
        PerformanceView v = service(true).performance("a");

        assertThat(v.points()).hasSize(3);
        // day 1: bought 10, fee 1 -> cash 40 - 10 - 1
        assertThat(v.points().get(0).cash()).isEqualByComparingTo("29");
        assertThat(v.points().get(0).invested()).isEqualByComparingTo("10");
        // day 2: nothing new
        assertThat(v.points().get(1).cash()).isEqualByComparingTo("29");
        // day 3: sold 5, second fee
        assertThat(v.points().get(2).cash()).isEqualByComparingTo("33");
        assertThat(v.points().get(2).invested()).isEqualByComparingTo("5");
        assertThat(v.points().get(2).fees()).isEqualByComparingTo("2");
    }

    @Test
    void aFillOnADayWithoutRecordedEquityCountsFromTheNextRecordedDay() {
        equity.put(D1, n("40"));
        equity.put(D3, n("40"));
        flows = List.of(new DayFlow(D2, n("10"), n("0"), n("1")));
        PerformanceView v = service(true).performance("a");
        assertThat(v.points().get(0).invested()).isEqualByComparingTo("0");
        assertThat(v.points().get(1).invested()).isEqualByComparingTo("10");
    }

    @Test
    void summaryHasProfitReturnAndTheDeepestFallFromAPeak() {
        equity.put(D1, n("40"));
        equity.put(D2, n("50"));
        equity.put(D3, n("45"));
        PerformanceView v = service(true).performance("a");
        assertThat(v.summary().day()).isEqualTo(D3);
        assertThat(v.summary().equity()).isEqualByComparingTo("45");
        assertThat(v.summary().profit()).isEqualByComparingTo("5");
        assertThat(v.summary().profitPct()).isEqualByComparingTo("0.125");
        assertThat(v.summary().maxDrawdown()).isEqualByComparingTo("0.1");
    }

    @Test
    void anUnknownAgentIsNotFound() {
        assertThatThrownBy(() -> service(false).performance("a")).isInstanceOf(ManageAgents.AgentNotFoundException.class);
        assertThatThrownBy(() -> service(false).orders("a", 10)).isInstanceOf(ManageAgents.AgentNotFoundException.class);
    }

    @Test
    void theOrderLimitIsChecked() {
        assertThatThrownBy(() -> service(true).orders("a", 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service(true).orders("a", 501)).isInstanceOf(IllegalArgumentException.class);
        assertThat(service(true).orders("a", 500)).isEmpty();
    }
}
