package com.adrianrevilla.trading.application.read;

import java.math.BigDecimal;
import java.time.Instant;

/** An order of an agent as the screen lists it (ADR-0042). {@code amount} is in the base currency of the books. */
public record OrderRowView(String id, Instant createdAt, String isin, String side, BigDecimal amount, String state,
                           String note) {
}
