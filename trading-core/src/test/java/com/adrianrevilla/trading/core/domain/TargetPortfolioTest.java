package com.adrianrevilla.trading.core.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;

class TargetPortfolioTest {
    private static final Isin A = new Isin("IE00B4L5Y983");
    private static final Isin B = new Isin("IE00B5BMR087");

    @Test
    void sumAboveOneIsRejectedAndTheMessageNamesTheWeights() {
        assertThatThrownBy(() -> new TargetPortfolio(Map.of(A, new BigDecimal("0.75"), B, new BigDecimal("0.50"))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("1.25")
                .hasMessageContaining(A.value())
                .hasMessageContaining(B.value());
    }

    @Test
    void weightOutOfRangeNamesTheWeights() {
        assertThatThrownBy(() -> new TargetPortfolio(Map.of(A, new BigDecimal("-0.1"))))
                .hasMessageContaining("-0.1")
                .hasMessageContaining(A.value());
    }

    @Test
    void exactlyOneIsAccepted() {
        assertThat(new TargetPortfolio(Map.of(A, new BigDecimal("0.5"), B, new BigDecimal("0.5"))).weights()).hasSize(2);
    }

    @Test
    void isinMustHaveValidFormat() {
        assertThatThrownBy(() -> new Isin("spy")).isInstanceOf(IllegalArgumentException.class);
    }
}
