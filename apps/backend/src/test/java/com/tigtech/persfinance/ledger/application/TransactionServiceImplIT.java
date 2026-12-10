package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.application.TransactionService;
import com.tigtech.persfinance.ledger.domain.Transaction;

import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetPeriodRepository;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.ListTransactionsResponse;
import com.tigtech.persfinance.ledger.api.ReplaceTransactionItemsRequest;
import com.tigtech.persfinance.ledger.api.TransactionDetailsResponse;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.api.UpdateTransactionTagsRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class TransactionServiceImplIT {

    @Autowired
    private TransactionService transactionService;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private EnvironmentMemberRepository environmentMemberRepository;

    @Autowired
    private EnvironmentRepository environmentRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BudgetPeriodRepository budgetPeriodRepository;

    @Autowired
    private BudgetDefinitionRepository budgetDefinitionRepository;

    private User user;
    private Environment environment;
    private Account account;
    private Category expenseCategory;

    @BeforeEach
    void setup() {
        transactionRepository.deleteAll();
        budgetPeriodRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        accountRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        user = userRepository.save(User.builder()
                .displayName("Transaction Owner")
                .email("transactions@example.com")
                .authId("transactions-owner-sub")
                .status(UserStatus.ACTIVE)
                .build());

        environment = environmentRepository.save(Environment.builder()
                .name("Transactions Workspace")
                .type(EnvironmentType.PERSONAL)
                .baseCurrency("USD")
                .owner(user)
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(environment)
                .user(user)
                .role(EnvironmentRole.ADMIN)
                .build());

        account = accountRepository.save(Account.builder()
                .name("Checking")
                .currency("USD")
                .balance(new BigDecimal("1000.00"))
                .accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY)
                .environment(environment)
                .build());

        expenseCategory = categoryRepository.save(Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .environment(environment)
                .active(true)
                .build());
    }

    @Test
    void crud_flow_create_read_update_tags_and_soft_delete() {
        TransactionResponse created = transactionService.createTransaction(
                environment.getId(),
                user,
                buildExpenseRequest(new BigDecimal("42.50"), "Dinner")
        );

        assertThat(created.getParentId()).isNull();
        assertThat(created.isItemized()).isFalse();

        ListTransactionsResponse list = transactionService.listTransactions(
                environment.getId(),
                null,
                null,
                null,
                null,
                null,
                "POSTED",
                "transaction"
        );

        assertThat(list.getItems()).hasSize(1);
        assertThat(list.getItems().get(0).getId()).isEqualTo(created.getId());

        ListTransactionsResponse itemView = transactionService.listTransactions(
                environment.getId(),
                null,
                null,
                null,
                null,
                null,
                "POSTED",
                "item"
        );
        assertThat(itemView.getItems()).extracting(TransactionResponse::getId).containsExactly(created.getId());
        assertThat(list.getItems().get(0).getParentId()).isNull();

        UpdateTransactionTagsRequest tagsRequest = new UpdateTransactionTagsRequest();
        tagsRequest.setTagIds(List.of("tag-food", "tag-weekend"));
        TransactionResponse tagged = transactionService.updateTransactionTags(
                environment.getId(),
                created.getId(),
                user,
                tagsRequest
        );
        assertThat(tagged.getTagIds()).containsExactlyInAnyOrder("tag-food", "tag-weekend");

        TransactionResponse deleted = transactionService.softDeleteTransaction(environment.getId(), created.getId());
        assertThat(deleted.getStatus()).isEqualTo(TransactionStatus.DELETED);
        assertThat(transactionRepository.findById(created.getId()).orElseThrow().getStatus())
                .isEqualTo(TransactionStatus.DELETED);
    }

    @Test
    void split_flow_replace_items_creates_children_and_details_read_from_children() {
        TransactionResponse parent = transactionService.createTransaction(
                environment.getId(),
                user,
                buildExpenseRequest(new BigDecimal("30.00"), "Supermarket")
        );

        ReplaceTransactionItemsRequest splitRequest = new ReplaceTransactionItemsRequest();
        ReplaceTransactionItemsRequest.ItemRequest item1 = new ReplaceTransactionItemsRequest.ItemRequest();
        item1.setName("Fruits");
        item1.setCategoryId(expenseCategory.getId());
        item1.setAmount(new BigDecimal("10.00"));
        item1.setNote("Apples");

        ReplaceTransactionItemsRequest.ItemRequest item2 = new ReplaceTransactionItemsRequest.ItemRequest();
        item2.setName("Snacks");
        item2.setCategoryId(expenseCategory.getId());
        item2.setAmount(new BigDecimal("20.00"));
        item2.setNote("Chips");

        splitRequest.setItems(List.of(item1, item2));

        TransactionResponse split = transactionService.replaceTransactionItems(
                environment.getId(),
                parent.getId(),
                splitRequest
        );

        assertThat(split.isItemized()).isTrue();
        assertThat(split.getItemCount()).isEqualTo(2);

        TransactionDetailsResponse details = transactionService.getTransactionDetails(environment.getId(), parent.getId());
        assertThat(details.getItems()).hasSize(2);
        assertThat(details.getItems()).extracting("name").containsExactlyInAnyOrder("Fruits - Apples", "Snacks - Chips");

        // List endpoint should still show only parent rows (children have parent_id set).
        ListTransactionsResponse list = transactionService.listTransactions(
                environment.getId(),
                null,
                null,
                null,
                null,
                null,
                "POSTED",
                "transaction"
        );
        assertThat(list.getItems()).hasSize(1);
        assertThat(list.getItems().get(0).getId()).isEqualTo(parent.getId());

        ListTransactionsResponse itemView = transactionService.listTransactions(
                environment.getId(),
                null,
                null,
                null,
                null,
                null,
                "POSTED",
                "item"
        );
        assertThat(itemView.getItems()).extracting(TransactionResponse::getId).doesNotContain(parent.getId());
        assertThat(itemView.getItems()).extracting(TransactionResponse::getDescription)
                .containsExactlyInAnyOrder("Fruits - Apples", "Snacks - Chips");

                var children = transactionRepository.findAllByParentId(parent.getId());
                assertThat(children).hasSize(2);

                var firstChild = children.get(0);
                UpdateTransactionTagsRequest childTags = new UpdateTransactionTagsRequest();
                childTags.setTagIds(List.of("item-tag-1", "item-tag-2"));
                transactionService.updateTransactionTags(environment.getId(), firstChild.getId(), user, childTags);

                TransactionDetailsResponse detailsWithTags = transactionService.getTransactionDetails(environment.getId(), parent.getId());
                assertThat(detailsWithTags.getItems())
                                .anySatisfy((item) -> {
                                        if (item.getId().equals(firstChild.getId())) {
                                                assertThat(item.getTagIds()).containsExactlyInAnyOrder("item-tag-1", "item-tag-2");
                                        }
                                });

    }

    @Test
    void create_expense_returns_the_same_parent_for_the_same_merchant_amount_account_and_instant() {
        Instant when = Instant.parse("2026-11-30T21:05:45.579Z");
        CreateTransactionRequest request = buildExpenseRequest(new BigDecimal("10.38"), "ZABKA Z7180 K.2");
        request.setTransactionDate(when);

        TransactionResponse created = transactionService.createTransaction(environment.getId(), user, request);
        BigDecimal balanceAfterCreate = accountRepository.findById(account.getId()).orElseThrow().getBalance();

        CreateTransactionRequest retry = buildExpenseRequest(new BigDecimal("10.380"), "  zabka z7180 k.2  ");
        retry.setTransactionDate(Instant.parse("2026-11-30T22:05:45.579+01:00"));
        TransactionResponse again = transactionService.createTransaction(environment.getId(), user, retry);

        assertThat(again.getId()).isEqualTo(created.getId());
        assertThat(again.getStatus()).isEqualTo(TransactionStatus.POSTED);
        assertThat(accountRepository.findById(account.getId()).orElseThrow().getBalance())
                .isEqualByComparingTo(balanceAfterCreate);
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);

        Account other = accountRepository.save(Account.builder()
                .name("Other")
                .currency("USD")
                .balance(new BigDecimal("500.00"))
                .accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY)
                .environment(environment)
                .build());
        CreateTransactionRequest otherAccount = buildExpenseRequest(new BigDecimal("10.38"), "ZABKA Z7180 K.2");
        otherAccount.setAccountId(other.getId());
        otherAccount.setTransactionDate(when);
        TransactionResponse separate = transactionService.createTransaction(environment.getId(), user, otherAccount);
        assertThat(separate.getId()).isNotEqualTo(created.getId());

        transactionService.softDeleteTransaction(environment.getId(), created.getId());
        TransactionResponse replay = transactionService.createTransaction(environment.getId(), user, request);
        assertThat(replay.getId()).isEqualTo(created.getId());
        assertThat(replay.getStatus()).isEqualTo(TransactionStatus.DELETED);

        ListTransactionsResponse posted = transactionService.listTransactions(
                environment.getId(), null, null, null, null, null, "POSTED", "transaction");
        assertThat(posted.getItems()).extracting(TransactionResponse::getId).containsExactly(separate.getId());
    }

    @Test
    void create_income_and_expense_with_same_key_stay_separate() {
        Instant when = Instant.parse("2026-11-30T21:05:45.579Z");

        CreateTransactionRequest expense = buildExpenseRequest(new BigDecimal("10.38"), "ZABKA Z7180 K.2");
        expense.setTransactionDate(when);
        TransactionResponse expenseTx = transactionService.createTransaction(environment.getId(), user, expense);

        CreateTransactionRequest income = new CreateTransactionRequest();
        income.setAccountId(account.getId());
        income.setType(TransactionType.INCOME);
        income.setAmount(new BigDecimal("10.38"));
        income.setCurrency("USD");
        income.setTransactionDate(when);
        income.setMerchant("ZABKA Z7180 K.2");
        income.setCategoryId(expenseCategory.getId());
        TransactionResponse incomeTx = transactionService.createTransaction(environment.getId(), user, income);

        assertThat(incomeTx.getId()).isNotEqualTo(expenseTx.getId());
        assertThat(incomeTx.getType()).isEqualTo(TransactionType.INCOME);
        assertThat(expenseTx.getType()).isEqualTo(TransactionType.EXPENSE);
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(2);

        CreateTransactionRequest incomeRetry = new CreateTransactionRequest();
        incomeRetry.setAccountId(account.getId());
        incomeRetry.setType(TransactionType.INCOME);
        incomeRetry.setAmount(new BigDecimal("10.380"));
        incomeRetry.setCurrency("USD");
        incomeRetry.setTransactionDate(Instant.parse("2026-11-30T22:05:45.579+01:00"));
        incomeRetry.setMerchant("  zabka z7180 k.2  ");
        TransactionResponse incomeAgain = transactionService.createTransaction(environment.getId(), user, incomeRetry);
        assertThat(incomeAgain.getId()).isEqualTo(incomeTx.getId());
    }

    @Test
    void clear_items_removes_children_and_sets_parent_back_to_single_transaction() {
        TransactionResponse parent = transactionService.createTransaction(
                environment.getId(),
                user,
                buildExpenseRequest(new BigDecimal("15.00"), "Coffee Shop")
        );

        ReplaceTransactionItemsRequest splitRequest = new ReplaceTransactionItemsRequest();
        ReplaceTransactionItemsRequest.ItemRequest item = new ReplaceTransactionItemsRequest.ItemRequest();
        item.setName("Coffee");
        item.setCategoryId(expenseCategory.getId());
        item.setAmount(new BigDecimal("15.00"));
        splitRequest.setItems(List.of(item));

        transactionService.replaceTransactionItems(environment.getId(), parent.getId(), splitRequest);
        assertThat(transactionRepository.findAllByParentId(parent.getId())).hasSize(1);

        TransactionResponse cleared = transactionService.clearTransactionItems(environment.getId(), parent.getId());
        assertThat(cleared.isItemized()).isFalse();
        assertThat(cleared.getItemCount()).isZero();
        assertThat(transactionRepository.findAllByParentId(parent.getId())).isEmpty();
    }

    @Test
    void create_expense_with_the_same_client_ref_returns_one_transaction_whatever_the_time() {
        java.util.UUID clientRef = java.util.UUID.randomUUID();
        CreateTransactionRequest first = buildExpenseRequest(new BigDecimal("3.54"), "SPAR/INTERSPAR");
        first.setClientRef(clientRef);
        first.setTransactionDate(Instant.parse("2026-12-04T10:15:32.000Z"));
        TransactionResponse created = transactionService.createTransaction(environment.getId(), user, first);
        BigDecimal balanceAfterCreate = accountRepository.findById(account.getId()).orElseThrow().getBalance();

        CreateTransactionRequest resend = buildExpenseRequest(new BigDecimal("3.54"), "SPAR/INTERSPAR");
        resend.setClientRef(clientRef);
        resend.setTransactionDate(Instant.parse("2026-12-04T11:40:00.000Z"));
        TransactionResponse again = transactionService.createTransaction(environment.getId(), user, resend);

        assertThat(again.getId()).isEqualTo(created.getId());
        assertThat(again.getClientRef()).isEqualTo(clientRef);
        assertThat(again.getTransactionDate()).isEqualTo(Instant.parse("2026-12-04T10:15:32.000Z"));
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
        assertThat(accountRepository.findById(account.getId()).orElseThrow().getBalance())
                .isEqualByComparingTo(balanceAfterCreate);
    }

    @Test
    void create_expense_with_a_client_ref_adopts_a_matching_row_created_without_one() {
        Instant when = Instant.parse("2026-12-04T10:15:32.000Z");
        CreateTransactionRequest legacy = buildExpenseRequest(new BigDecimal("3.54"), "SPAR/INTERSPAR");
        legacy.setTransactionDate(when);
        TransactionResponse created = transactionService.createTransaction(environment.getId(), user, legacy);
        assertThat(created.getClientRef()).isNull();

        java.util.UUID clientRef = java.util.UUID.randomUUID();
        CreateTransactionRequest keyed = buildExpenseRequest(new BigDecimal("3.54"), "SPAR/INTERSPAR");
        keyed.setTransactionDate(when);
        keyed.setClientRef(clientRef);
        TransactionResponse adopted = transactionService.createTransaction(environment.getId(), user, keyed);

        assertThat(adopted.getId()).isEqualTo(created.getId());
        assertThat(transactionRepository.findById(created.getId()).orElseThrow().getClientRef()).isEqualTo(clientRef);
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
    }

    @Test
    void create_expense_with_different_client_refs_creates_separate_transactions() {
        CreateTransactionRequest first = buildExpenseRequest(new BigDecimal("3.54"), "SPAR/INTERSPAR");
        first.setClientRef(java.util.UUID.randomUUID());
        first.setTransactionDate(Instant.parse("2026-12-04T10:15:32.000Z"));
        CreateTransactionRequest second = buildExpenseRequest(new BigDecimal("3.54"), "SPAR/INTERSPAR");
        second.setClientRef(java.util.UUID.randomUUID());
        second.setTransactionDate(Instant.parse("2026-12-04T10:17:05.000Z"));

        TransactionResponse a = transactionService.createTransaction(environment.getId(), user, first);
        TransactionResponse b = transactionService.createTransaction(environment.getId(), user, second);

        assertThat(a.getId()).isNotEqualTo(b.getId());
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(2);
    }

    private CreateTransactionRequest buildExpenseRequest(BigDecimal amount, String merchant) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setAccountId(account.getId());
        request.setType(TransactionType.EXPENSE);
        request.setAmount(amount);
        request.setCurrency("USD");
        request.setTransactionDate(Instant.now());
        request.setCategoryId(expenseCategory.getId());
        request.setMerchant(merchant);
        request.setDescription("integration-test");
        return request;
    }
}
