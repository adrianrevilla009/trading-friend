package com.adrianrevilla.trading.adapter.out.persistence;

import com.adrianrevilla.trading.application.port.out.AgentPerformanceReadModel;
import com.adrianrevilla.trading.application.read.OrderRowView;
import java.util.List;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;

/** Read side of an agent's performance: fills added up per UTC day and its orders. Never writes (ADR-0042). */
public class JdbcAgentPerformanceReadModel implements AgentPerformanceReadModel {
    private final JdbcTemplate jdbc;

    public JdbcAgentPerformanceReadModel(DataSource dataSource) {
        this.jdbc = new JdbcTemplate(dataSource);
    }

    @Override
    public List<DayFlow> flows(String agentId) {
        return jdbc.query("""
                SELECT (f.filled_at AT TIME ZONE 'UTC')::date AS day,
                       COALESCE(sum(CASE WHEN o.side = 'BUY' THEN f.amount_eur END), 0) AS bought,
                       COALESCE(sum(CASE WHEN o.side = 'SELL' THEN f.amount_eur END), 0) AS sold,
                       COALESCE(sum(f.fee_eur), 0) AS fees
                FROM fill f JOIN trade_order o ON o.id = f.order_id
                WHERE o.agent_id = ?
                GROUP BY 1 ORDER BY 1
                """, (rs, n) -> new DayFlow(rs.getObject("day", java.time.LocalDate.class), rs.getBigDecimal("bought"),
                rs.getBigDecimal("sold"), rs.getBigDecimal("fees")), agentId);
    }

    @Override
    public List<OrderRowView> orders(String agentId, int limit) {
        return jdbc.query("""
                SELECT o.id, o.created_at, i.isin, o.side, o.amount_eur, o.state, o.note
                FROM trade_order o JOIN instrument i ON i.id = o.instrument_id
                WHERE o.agent_id = ?
                ORDER BY o.created_at DESC, o.id LIMIT ?
                """, (rs, n) -> new OrderRowView(rs.getString("id"), rs.getTimestamp("created_at").toInstant(),
                rs.getString("isin").trim(), rs.getString("side"), rs.getBigDecimal("amount_eur"),
                rs.getString("state"), rs.getString("note")), agentId, limit);
    }
}
