package com.adrianrevilla.trading.application.port.in;

import com.adrianrevilla.trading.application.read.OrderRowView;
import com.adrianrevilla.trading.application.read.PerformanceView;
import java.util.List;

/** Input port (queries, CQRS level 1): how an agent is doing and what it ordered. Reads only (ADR-0042). */
public interface QueryAgentPerformance {
    /** @throws ManageAgents.AgentNotFoundException when there is no such agent */
    PerformanceView performance(String agentId);

    /** Newest first, at most {@code limit}. @throws ManageAgents.AgentNotFoundException when there is no such agent */
    List<OrderRowView> orders(String agentId, int limit);
}
