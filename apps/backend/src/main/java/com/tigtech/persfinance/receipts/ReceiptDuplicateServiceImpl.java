package com.tigtech.persfinance.receipts;

import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.receipts.api.ReceiptDuplicateService;
import com.tigtech.persfinance.receipts.api.ReceiptDuplicateCandidateResponse;
import com.tigtech.persfinance.receipts.api.ReceiptDuplicateCheckRequest;
import com.tigtech.persfinance.receipts.api.ReceiptDuplicateCheckResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReceiptDuplicateServiceImpl implements ReceiptDuplicateService {

    private static final BigDecimal AMOUNT_TOLERANCE = new BigDecimal("0.01");
    private static final Duration TIME_WINDOW_WITH_HOUR = Duration.ofMinutes(10);

    private final TransactionRepository transactionRepository;

    @Override
    public ReceiptDuplicateCheckResponse findPossibleDuplicates(UUID environmentId, ReceiptDuplicateCheckRequest request) {
        String merchant = request.getMerchant().trim();
        DateWindow window = resolveDateWindow(request.getReceiptDate());

        List<Transaction> matches = transactionRepository.findPossibleReceiptDuplicates(
                environmentId,
                merchant,
                window.from(),
                window.to()
        );

        if (request.getTotalAmount() != null) {
            matches = matches.stream()
                    .filter(transaction -> transaction.getAmount() != null)
                    .filter(transaction -> transaction.getAmount()
                            .subtract(request.getTotalAmount())
                            .abs()
                            .compareTo(AMOUNT_TOLERANCE) <= 0)
                    .toList();
        }

        List<ReceiptDuplicateCandidateResponse> candidates = matches.stream()
                .limit(5)
                .map(this::toCandidate)
                .toList();

        boolean duplicateFound = !candidates.isEmpty();
        String message = duplicateFound
                ? "Possible duplicate detected: this receipt may have already been uploaded."
                : "No duplicate receipt detected.";

        return ReceiptDuplicateCheckResponse.builder()
                .duplicateFound(duplicateFound)
                .message(message)
                .candidates(candidates)
                .build();
    }

    private ReceiptDuplicateCandidateResponse toCandidate(Transaction transaction) {
        return ReceiptDuplicateCandidateResponse.builder()
                .transactionId(transaction.getId())
                .merchant(transaction.getMerchant())
                .transactionDate(transaction.getTransactionDate())
                .amount(transaction.getAmount())
                .currency(transaction.getCurrency())
                .description(transaction.getDescription())
                .build();
    }

    private DateWindow resolveDateWindow(String rawReceiptDate) {
        String normalized = rawReceiptDate == null ? "" : rawReceiptDate.trim();

        try {
            Instant instant = Instant.parse(normalized);
            return new DateWindow(
                    instant.minus(TIME_WINDOW_WITH_HOUR),
                    instant.plus(TIME_WINDOW_WITH_HOUR)
            );
        } catch (DateTimeParseException ignored) {
            // Continue trying other formats
        }

        try {
            OffsetDateTime offsetDateTime = OffsetDateTime.parse(normalized);
            Instant instant = offsetDateTime.toInstant();
            return new DateWindow(
                    instant.minus(TIME_WINDOW_WITH_HOUR),
                    instant.plus(TIME_WINDOW_WITH_HOUR)
            );
        } catch (DateTimeParseException ignored) {
            // Continue trying other formats
        }

        try {
            LocalDateTime localDateTime = LocalDateTime.parse(normalized, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
            Instant instant = localDateTime.atZone(ZoneOffset.UTC).toInstant();
            return new DateWindow(
                    instant.minus(TIME_WINDOW_WITH_HOUR),
                    instant.plus(TIME_WINDOW_WITH_HOUR)
            );
        } catch (DateTimeParseException ignored) {
            // Continue trying date-only format
        }

        LocalDate localDate = LocalDate.parse(normalized, DateTimeFormatter.ISO_LOCAL_DATE);
        Instant from = localDate.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant to = localDate.plusDays(1).atStartOfDay(ZoneOffset.UTC).minusNanos(1).toInstant();
        return new DateWindow(from, to);
    }

    private record DateWindow(Instant from, Instant to) {
    }
}
