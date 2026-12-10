package com.tigtech.persfinance.ledger.domain;
import com.tigtech.persfinance.ledger.domain.ExpenseIdempotency;

import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ExpenseIdempotencyTest {

    private static final UUID ENV = UUID.randomUUID();
    private static final UUID ACCOUNT = UUID.randomUUID();
    private static final UUID CLIENT_REF = UUID.randomUUID();
    private static final Instant WHEN = Instant.parse("2026-12-04T10:15:32Z");
    private static final BigDecimal AMOUNT = new BigDecimal("3.54");

    private TransactionRepository repository;
    private ExpenseIdempotency idempotency;

    @BeforeEach
    void setUp() {
        repository = mock(TransactionRepository.class);
        idempotency = new ExpenseIdempotency(repository);
    }

    @Test
    void returns_the_row_holding_the_client_ref_without_the_field_match() {
        Transaction keyed = Transaction.builder().clientRef(CLIENT_REF).build();
        when(repository.findByEnvironmentIdAndClientRef(ENV, CLIENT_REF)).thenReturn(Optional.of(keyed));

        assertThat(find(CLIENT_REF)).isSameAs(keyed);
        verify(repository, never()).findParentIdempotencyMatches(any(), any(), any(), any(), any(), any());
    }

    @Test
    void a_field_match_without_a_key_takes_the_client_ref() {
        Transaction legacy = Transaction.builder().transactionDate(WHEN).build();
        when(repository.findByEnvironmentIdAndClientRef(ENV, CLIENT_REF)).thenReturn(Optional.empty());
        when(repository.findParentIdempotencyMatches(any(), any(), any(), any(), any(), any()))
                .thenReturn(List.of(legacy));
        when(repository.save(legacy)).thenReturn(legacy);

        assertThat(find(CLIENT_REF)).isSameAs(legacy);
        assertThat(legacy.getClientRef()).isEqualTo(CLIENT_REF);
        verify(repository).save(legacy);
    }

    @Test
    void a_field_match_with_another_key_keeps_its_key() {
        UUID otherRef = UUID.randomUUID();
        Transaction other = Transaction.builder().clientRef(otherRef).transactionDate(WHEN).build();
        when(repository.findByEnvironmentIdAndClientRef(ENV, CLIENT_REF)).thenReturn(Optional.empty());
        when(repository.findParentIdempotencyMatches(any(), any(), any(), any(), any(), any()))
                .thenReturn(List.of(other));

        assertThat(find(CLIENT_REF)).isSameAs(other);
        assertThat(other.getClientRef()).isEqualTo(otherRef);
        verify(repository, never()).save(any());
    }

    @Test
    void without_a_client_ref_only_the_field_match_runs() {
        when(repository.findParentIdempotencyMatches(any(), any(), any(), any(), any(), any()))
                .thenReturn(List.of());

        assertThat(find(null)).isNull();
        verify(repository, never()).findByEnvironmentIdAndClientRef(any(), any());
        verify(repository, never()).save(any());
    }

    @Test
    void nothing_found_returns_null() {
        when(repository.findByEnvironmentIdAndClientRef(ENV, CLIENT_REF)).thenReturn(Optional.empty());
        when(repository.findParentIdempotencyMatches(any(), any(), any(), any(), any(), any()))
                .thenReturn(List.of());

        assertThat(find(CLIENT_REF)).isNull();
    }

    private Transaction find(UUID clientRef) {
        return idempotency.findExistingParent(
                ENV, clientRef, ACCOUNT, TransactionType.EXPENSE, "SPAR/INTERSPAR", AMOUNT, WHEN);
    }
}
