package com.tigtech.persfinance.notifications.application;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tigtech.persfinance.notifications.api.BankNotificationRule;
import com.tigtech.persfinance.notifications.api.NotificationRulesDocument;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

class NotificationRulesCatalogTest {

    @Test
    void registryCoversTheFourteenBanksAtVersionOne() throws Exception {
        NotificationRulesCatalog catalog = new NotificationRulesCatalog(new ObjectMapper());
        NotificationRulesDocument document = catalog.document();

        assertThat(document.version()).isEqualTo(1);
        Set<String> codes = document.rules().stream()
                .map(BankNotificationRule::bankCode)
                .collect(Collectors.toSet());
        assertThat(codes).containsExactlyInAnyOrder(
                "millennium-bcp", "millennium", "pko-bp", "pekao", "mbank", "ing",
                "santander", "alior", "bnp", "credit-agri", "citi", "nest", "velobank", "revolut");
        assertThat(document.rules()).allSatisfy(rule -> {
            assertThat(rule.keywordPayment()).contains("payment");
            assertThat(rule.keywordIncome()).contains("received", "credit", "incoming");
            assertThat(rule.keywordDeclined()).containsExactly("declined");
            assertThat(rule.displayName()).isNotBlank();
        });
    }
}
