package com.adrianrevilla.trading.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.adrianrevilla.trading.core.domain.Isin;
import java.time.LocalDate;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** The queries behind the performance charts, against a real PostgreSQL (ADR-0042). */
@Testcontainers
class AgentPerformanceReadModelTest {
    @Container
    static final PostgreSQLContainer<?> PG = new PostgreSQLContainer<>("postgres:16-alpine");
    private static final Isin ISIN = new Isin("IE00B4L5Y983");

    private JdbcTemplate jdbc;
    private JdbcAgentPerformanceReadModel model;
    private long instrumentId;

    @BeforeEach
    void setUp() {
        PGSimpleDataSource ds = new PGSimpleDataSource();
        ds.setUrl(PG.getJdbcUrl());
        ds.setUser(PG.getUsername());
        ds.setPassword(PG.getPassword());
        Flyway flyway = Flyway.configure().dataSource(ds).cleanDisabled(false).load();
        flyway.clean();
        flyway.migrate();
        new JdbcBarRepository(ds).ensureInstrument(ISIN, "XETRA", "EUR", "ACC");
        jdbc = new JdbcTemplate(ds);
        model = new JdbcAgentPerformanceReadModel(ds);
        instrumentId = jdbc.queryForObject("SELECT id FROM instrument WHERE isin = ?", Long.class, ISIN.value());
    }

    private UUID order(String agent, String side, String amount, String state, String createdAt) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO trade_order (id, agent_id, instrument_id, side, amount_eur, state, created_at) "
                + "VALUES (?, ?, ?, ?, ?::numeric, ?, ?::timestamptz)", id, agent, instrumentId, side, amount, state, createdAt);
        return id;
    }

    private void fill(UUID order, String amount, String fee, String at) {
        jdbc.update("INSERT INTO fill (id, order_id, quantity, price, fee_eur, filled_at, amount_eur) "
                + "VALUES (?, ?, 1, 1, ?::numeric, ?::timestamptz, ?::numeric)", UUID.randomUUID(), order, fee, at, amount);
    }

    @Test
    void fillsAreAddedUpPerUtcDayAndSplitIntoBoughtSoldAndFees() {
        UUID b1 = order("a", "BUY", "10", "FILLED", "2026-12-01T21:30:00Z");
        UUID b2 = order("a", "BUY", "5", "FILLED", "2026-12-01T21:31:00Z");
        UUID s1 = order("a", "SELL", "8", "FILLED", "2026-12-03T21:30:00Z");
        UUID other = order("b", "BUY", "99", "FILLED", "2026-12-01T21:30:00Z");
        fill(b1, "10", "1", "2026-12-01T21:30:05Z");
        fill(b2, "5", "1", "2026-12-01T23:59:59Z");
        fill(s1, "8", "1", "2026-12-03T21:30:05Z");
        fill(other, "99", "1", "2026-12-01T21:30:05Z");

        var flows = model.flows("a");

        assertThat(flows).hasSize(2);
        assertThat(flows.get(0).day()).isEqualTo(LocalDate.parse("2026-12-01"));
        assertThat(flows.get(0).bought()).isEqualByComparingTo("15");
        assertThat(flows.get(0).sold()).isEqualByComparingTo("0");
        assertThat(flows.get(0).fees()).isEqualByComparingTo("2");
        assertThat(flows.get(1).day()).isEqualTo(LocalDate.parse("2026-12-03"));
        assertThat(flows.get(1).sold()).isEqualByComparingTo("8");
        assertThat(model.flows("nobody")).isEmpty();
    }

    @Test
    void ordersAreListedNewestFirstWithTheirIsinAndLimitedToTheAgent() {
        order("a", "BUY", "10", "FILLED", "2026-12-01T21:30:00Z");
        order("a", "SELL", "8", "SUBMITTED", "2026-12-03T21:30:00Z");
        order("b", "BUY", "99", "FILLED", "2026-12-02T21:30:00Z");

        var orders = model.orders("a", 10);

        assertThat(orders).hasSize(2);
        assertThat(orders.get(0).side()).isEqualTo("SELL");
        assertThat(orders.get(0).state()).isEqualTo("SUBMITTED");
        assertThat(orders.get(0).isin()).isEqualTo(ISIN.value());
        assertThat(orders.get(1).amount()).isEqualByComparingTo("10");
        assertThat(model.orders("a", 1)).hasSize(1);
    }
}
