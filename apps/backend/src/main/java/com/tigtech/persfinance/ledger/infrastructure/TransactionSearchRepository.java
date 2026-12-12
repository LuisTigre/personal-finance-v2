package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.SearchText;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Free-text search over parent transactions and their line items.
 *
 * A parent is returned when every word of the term appears either in its own text
 * (merchant, description, account names, category name) or in the text of one of its
 * items (name and merchant). Items are matched with EXISTS, so a parent is returned
 * once however many items match. Matching ignores case and accents (see SearchText).
 * Scope and filters are the same as TransactionRepository.findAllInEnvironment and
 * findAllInAccount.
 */
@Repository
public class TransactionSearchRepository {

    private static final String PARENT_TEXT = normalized(
            "concat(coalesce(t.merchant, ''), ' ', coalesce(t.description, ''), ' ', "
                    + "coalesce(a.name, ''), ' ', coalesce(fa.name, ''), ' ', coalesce(ta.name, ''), ' ', "
                    + "coalesce(c.name, ''))");

    private static final String ITEM_TEXT = normalized(
            "concat(coalesce(i.description, ''), ' ', coalesce(i.merchant, ''))");

    @PersistenceContext
    private EntityManager entityManager;

    public List<Transaction> searchParents(UUID environmentId,
                                           UUID accountId,
                                           Instant fromDate,
                                           Instant toDate,
                                           TransactionStatus status,
                                           List<String> words) {
        if (words.isEmpty()) {
            throw new IllegalArgumentException("words must not be empty");
        }

        StringBuilder jpql = new StringBuilder("""
                SELECT t FROM Transaction t
                LEFT JOIN t.account a
                LEFT JOIN t.fromAccount fa
                LEFT JOIN t.toAccount ta
                LEFT JOIN t.category c
                WHERE t.environment.id = :envId
                  AND t.parent IS NULL
                  AND t.status = :status
                  AND t.transactionDate >= :fromDate
                  AND t.transactionDate <= :toDate
                """);
        if (accountId != null) {
            jpql.append("  AND a.id = :accountId\n");
        }
        jpql.append("  AND ((").append(allWords(PARENT_TEXT, words.size())).append(")\n")
            // The environment condition is redundant (items share their parent's environment)
            // but lets PostgreSQL scan only this environment's items instead of all of them.
            .append("    OR EXISTS (SELECT 1 FROM Transaction i WHERE i.parent = t AND i.environment.id = :envId AND ")
            .append(allWords(ITEM_TEXT, words.size())).append("))\n")
            .append("ORDER BY t.transactionDate DESC");

        TypedQuery<Transaction> query = entityManager.createQuery(jpql.toString(), Transaction.class)
                .setParameter("envId", environmentId)
                .setParameter("status", status)
                .setParameter("fromDate", fromDate)
                .setParameter("toDate", toDate)
                .setParameter("fromChars", SearchText.FROM_CHARS)
                .setParameter("toChars", SearchText.TO_CHARS);
        if (accountId != null) {
            query.setParameter("accountId", accountId);
        }
        for (int n = 0; n < words.size(); n++) {
            query.setParameter("w" + n, SearchText.likePattern(words.get(n)));
        }
        return query.getResultList();
    }

    private static String normalized(String expression) {
        // The cast tells Hibernate the function returns text, so LIKE accepts it.
        return "cast(function('translate', lower(" + expression + "), :fromChars, :toChars) as String)";
    }

    private static String allWords(String text, int count) {
        StringBuilder out = new StringBuilder();
        for (int n = 0; n < count; n++) {
            if (n > 0) {
                out.append(" AND ");
            }
            out.append(text).append(" LIKE :w").append(n).append(" ESCAPE '\\'");
        }
        return out.toString();
    }
}
