package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.api.ListTransactionsResponse;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Search of the transaction list (q) over parents and their line items.
 */
@SpringBootTest
@ActiveProfiles("test")
class TransactionSearchIT {

    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private Environment environment;
    private Account checking;
    private Account card;
    private Category food;
    private Category home;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);

        user = userRepository.save(User.builder()
                .displayName("Search Owner")
                .email("search@example.com")
                .authId("search-owner-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Search Workspace");
        checking = newAccount(environment, "Checking");
        card = newAccount(environment, "Card");
        food = newCategory(environment, "Food");
        home = newCategory(environment, "Home");
    }

    @Test
    void parent_only_match_returns_the_parent_as_before() {
        Transaction lidl = parent("Lidl", checking, food, "2026-12-01T10:00:00Z");
        parent("Biedronka", checking, food, "2026-12-02T10:00:00Z");

        List<TransactionResponse> rows = search("lidl");

        assertThat(ids(rows)).containsExactly(lidl.getId());
        assertThat(rows.get(0).getMatchedOnParent()).isTrue();
        assertThat(rows.get(0).getMatchedItemIds()).isEmpty();
    }

    @Test
    void child_only_match_returns_the_parent_with_the_matching_items() {
        Transaction receipt = parent("Biedronka", checking, food, "2026-12-01T10:00:00Z");
        Transaction water = item(receipt, "Spring Water");
        item(receipt, "Bread");
        parent("Lidl", checking, food, "2026-12-02T10:00:00Z");

        List<TransactionResponse> rows = search("spring water");

        assertThat(ids(rows)).containsExactly(receipt.getId());
        assertThat(rows.get(0).getMatchedOnParent()).isFalse();
        assertThat(rows.get(0).getMatchedItemIds()).containsExactly(water.getId());
    }

    @Test
    void parent_and_several_items_matching_return_the_parent_once_and_count_it_once() {
        Transaction receipt = parent("Water World", checking, food, "2026-12-01T10:00:00Z", "30.00");
        Transaction spring = item(receipt, "Spring Water");
        Transaction sparkling = item(receipt, "Sparkling Water");

        ListTransactionsResponse response = list("water", null, null, "transaction");

        assertThat(ids(response.getItems())).containsExactly(receipt.getId());
        assertThat(response.getItems().get(0).getMatchedOnParent()).isTrue();
        assertThat(response.getItems().get(0).getMatchedItemIds()).containsExactlyInAnyOrder(spring.getId(), sparkling.getId());
        assertThat(response.getTotals().getTotalExpense()).isEqualByComparingTo("30.00");
    }

    @Test
    void matching_ignores_case_and_accents_in_both_directions() {
        Transaction accented = parent("Biedronka", checking, food, "2026-12-01T10:00:00Z");
        item(accented, "Água Mineral");
        Transaction plain = parent("Lidl", checking, food, "2026-12-02T10:00:00Z");
        item(plain, "Agua con gas");
        Transaction polish = parent("Żabka", checking, food, "2026-12-03T10:00:00Z");
        Transaction shouting = parent("Kiosk", checking, food, "2026-12-04T10:00:00Z");
        item(shouting, "ŻYWIEC ZDRÓJ");

        assertThat(ids(search("AGUA"))).containsExactlyInAnyOrder(accented.getId(), plain.getId());
        assertThat(ids(search("água"))).containsExactlyInAnyOrder(accented.getId(), plain.getId());
        assertThat(ids(search("zabka"))).containsExactly(polish.getId());
        // Accented capitals are mapped too, not left to LOWER (see SearchText).
        assertThat(ids(search("zywiec zdroj"))).containsExactly(shouting.getId());
    }

    @Test
    void two_character_term_matches_items_in_every_parent_that_has_them() {
        Transaction first = parent("Biedronka", checking, food, "2026-12-01T10:00:00Z");
        item(first, "Biscuit");
        Transaction second = parent("Lidl", checking, food, "2026-12-02T10:00:00Z");
        item(second, "KitKat");
        Transaction none = parent("Rossmann", checking, home, "2026-12-03T10:00:00Z");
        item(none, "Soap");

        assertThat(ids(search("it"))).containsExactlyInAnyOrder(first.getId(), second.getId());
    }

    @Test
    void one_character_term_keeps_the_old_parent_only_search() {
        Transaction receipt = parent("Biedronka", checking, food, "2026-12-01T10:00:00Z");
        item(receipt, "Xylitol gum");

        List<TransactionResponse> rows = search("x");

        assertThat(rows).isEmpty();
    }

    @Test
    void multi_word_term_matches_the_phrase_and_the_words_in_any_order_phrase_first() {
        Transaction phrase = parent("Biedronka", checking, food, "2026-11-01T10:00:00Z");
        Transaction phraseItem = item(phrase, "Spring Water 1.5L");
        Transaction words = parent("Lidl", checking, food, "2026-12-01T10:00:00Z");
        Transaction wordsItem = item(words, "Water from a mountain spring");
        Transaction onlyOne = parent("Aldi", checking, food, "2026-12-02T10:00:00Z");
        item(onlyOne, "Spring onion");

        List<TransactionResponse> rows = search("spring water");
        // The phrase match is older but comes first.
        assertThat(ids(rows)).containsExactly(phrase.getId(), words.getId());
        assertThat(rows.get(0).getMatchedItemIds()).containsExactly(phraseItem.getId());
        assertThat(rows.get(1).getMatchedItemIds()).containsExactly(wordsItem.getId());

        // Reversed order: no row has the phrase "water spring", so date order.
        assertThat(ids(search("water spring"))).containsExactly(words.getId(), phrase.getId());
    }

    @Test
    void search_combines_with_the_account_and_type_filters() {
        Transaction inChecking = parent("Biedronka", checking, food, "2026-12-01T10:00:00Z");
        item(inChecking, "Spring Water");
        Transaction onCard = parent("Biedronka", card, food, "2026-12-02T10:00:00Z");
        item(onCard, "Spring Water");
        Transaction income = save(Transaction.builder()
                .type(TransactionType.INCOME)
                .amount(new BigDecimal("5.00"))
                .currency("PLN")
                .merchant("Spring Water refund")
                .transactionDate(Instant.parse("2026-12-03T10:00:00Z"))
                .account(checking)
                .environment(environment)
                .createdBy(user));

        assertThat(ids(list("spring water", checking.getId(), null, "transaction").getItems()))
                .containsExactlyInAnyOrder(inChecking.getId(), income.getId());
        assertThat(ids(list("spring water", checking.getId(), "EXPENSE", "transaction").getItems()))
                .containsExactly(inChecking.getId());
    }

    @Test
    void search_does_not_cross_environments() {
        Environment other = newEnvironment("Other Workspace");
        Account otherAccount = newAccount(other, "Other");
        Transaction foreign = save(Transaction.builder()
                .type(TransactionType.EXPENSE)
                .amount(new BigDecimal("10.00"))
                .currency("PLN")
                .merchant("Biedronka")
                .transactionDate(Instant.parse("2026-12-01T10:00:00Z"))
                .account(otherAccount)
                .environment(other)
                .createdBy(user)
                .isItemized(true));
        item(foreign, "Spring Water");
        Transaction mine = parent("Lidl", checking, food, "2026-12-02T10:00:00Z");
        item(mine, "Spring Water");

        assertThat(ids(search("spring water"))).containsExactly(mine.getId());
    }

    @Test
    void item_view_shows_only_matching_items_unless_the_parent_itself_matched() {
        Transaction byItem = parent("Biedronka", checking, food, "2026-12-01T10:00:00Z");
        Transaction water = item(byItem, "Spring Water");
        item(byItem, "Bread");
        Transaction byParent = parent("Water World", checking, food, "2026-12-02T10:00:00Z");
        Transaction chips = item(byParent, "Chips");
        Transaction soda = item(byParent, "Soda");

        List<TransactionResponse> rows = list("water", null, null, "item").getItems();

        assertThat(ids(rows)).containsExactlyInAnyOrder(water.getId(), chips.getId(), soda.getId());
    }

    // --- helpers -------------------------------------------------------------

    private List<TransactionResponse> search(String q) {
        return list(q, null, null, "transaction").getItems();
    }

    private ListTransactionsResponse list(String q, UUID accountId, String type, String view) {
        return transactionService.listTransactions(environment.getId(), accountId, null, null, type, q, "POSTED", view);
    }

    private static List<UUID> ids(List<TransactionResponse> rows) {
        return rows.stream().map(TransactionResponse::getId).toList();
    }

    private Transaction parent(String merchant, Account account, Category category, String date) {
        return parent(merchant, account, category, date, "10.00");
    }

    private Transaction parent(String merchant, Account account, Category category, String date, String amount) {
        return save(Transaction.builder()
                .type(TransactionType.EXPENSE)
                .amount(new BigDecimal(amount))
                .currency("PLN")
                .merchant(merchant)
                .transactionDate(Instant.parse(date))
                .account(account)
                .category(category)
                .environment(environment)
                .createdBy(user)
                .isItemized(true));
    }

    private Transaction item(Transaction parent, String name) {
        return save(Transaction.builder()
                .type(TransactionType.EXPENSE)
                .amount(new BigDecimal("1.00"))
                .currency("PLN")
                .description(name)
                .transactionDate(parent.getTransactionDate())
                .account(parent.getAccount())
                .environment(parent.getEnvironment())
                .createdBy(user)
                .parent(parent));
    }

    private Transaction save(Transaction.TransactionBuilder builder) {
        return transactionRepository.save(builder.build());
    }

    private Environment newEnvironment(String name) {
        Environment env = environmentRepository.save(Environment.builder()
                .name(name)
                .type(EnvironmentType.SHARED)
                .baseCurrency("PLN")
                .owner(user)
                .build());
        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(env)
                .user(user)
                .role(EnvironmentRole.ADMIN)
                .build());
        return env;
    }

    private Account newAccount(Environment env, String name) {
        return accountRepository.save(Account.builder()
                .name(name)
                .currency("PLN")
                .balance(new BigDecimal("1000.00"))
                .accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY)
                .environment(env)
                .build());
    }

    private Category newCategory(Environment env, String name) {
        return categoryRepository.save(Category.builder()
                .name(name)
                .type(TransactionType.EXPENSE)
                .environment(env)
                .active(true)
                .build());
    }
}
