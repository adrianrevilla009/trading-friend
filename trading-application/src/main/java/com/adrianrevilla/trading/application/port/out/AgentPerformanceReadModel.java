package com.adrianrevilla.trading.application.port.out;

import com.adrianrevilla.trading.application.read.OrderRowView;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Output port (read side): what an agent bought, sold and paid per day, and its orders. Never writes (ADR-0042). */
public interface AgentPerformanceReadModel {
    /** Fills of the agent added up per UTC day, oldest first. */
    List<DayFlow> flows(String agentId);

    /** Newest first, at most {@code limit}. */
    List<OrderRowView> orders(String agentId, int limit);

    record DayFlow(LocalDate day, BigDecimal bought, BigDecimal sold, BigDecimal fees) {
    }
}
