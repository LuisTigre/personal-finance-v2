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
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.LinkRecurringRequest;
import com.tigtech.persfinance.ledger.api.RecurringItemRequest;
import com.tigtech.persfinance.ledger.api.RecurringItemResponse;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.RecurringAmountMode;
import com.tigtech.persfinance.ledger.domain.RecurringAutoReview;
import com.tigtech.persfinance.ledger.domain.RecurringFrequencyUnit;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Recurring items live on the server, per environment. A real transaction linked to an item
 * is its payment and moves the next date on; nothing fake is added to the ledger.
 */
@SpringBootTest
@ActiveProfiles("test")
class RecurringItemIT {

    @Autowired private RecurringItemService recurringItemService;
    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private Environment environment;
    private Account checking;
    private LocalDate today;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        today = LocalDate.now(ZoneOffset.UTC);
        user = newUser("recurring-owner");
        environment = environmentRepository.save(Environment.builder()
                .name("Home").type(EnvironmentType.PERSONAL).baseCurrency("PLN").owner(user).build());
        member(environment, user, EnvironmentRole.ADMIN);
        checking = accountRepository.save(Account.builder()
                .name("Checking").currency("PLN").balance(new BigDecimal("1000.00"))
                .accountType(AccountType.CHECKING).category(AccountCategory.DEPOSITORY)
                .environment(environment).build());
    }

    @Test
    void an_item_is_created_with_sensible_defaults() {
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));

        assertThat(item.getId()).isNotNull();
        assertThat(item.getCurrency()).isEqualTo("PLN");
        assertThat(item.getType()).isEqualTo(TransactionType.EXPENSE);
        assertThat(item.getFrequencyUnit()).isEqualTo(RecurringFrequencyUnit.MONTH);
        assertThat(item.getFrequencyInterval()).isEqualTo(1);
        assertThat(item.isActive()).isTrue();
        assertThat(recurringItemService.list(environment.getId(), user)).hasSize(1);
    }

    @Test
    void a_range_without_bounds_is_the_amount_give_or_take_ten_percent() {
        RecurringItemRequest request = request("Electricity", "200.00", today);
        request.setAmountMode(RecurringAmountMode.RANGE);

        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request);

        assertThat(item.getAmountMin()).isEqualByComparingTo("180.00");
        assertThat(item.getAmountMax()).isEqualByComparingTo("220.00");
    }

    @Test
    void items_belong_to_one_environment() {
        recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));
        User other = newUser("other");
        Environment otherEnv = environmentRepository.save(Environment.builder()
                .name("Other").type(EnvironmentType.PERSONAL).baseCurrency("EUR").owner(other).build());
        member(otherEnv, other, EnvironmentRole.ADMIN);

        assertThat(recurringItemService.list(otherEnv.getId(), other)).isEmpty();
        assertStatus(() -> recurringItemService.list(environment.getId(), other), 403);
    }

    @Test
    void a_read_only_member_can_see_but_not_change() {
        User reader = newUser("reader");
        member(environment, reader, EnvironmentRole.READ);
        recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));

        assertThat(recurringItemService.list(environment.getId(), reader)).hasSize(1);
        assertStatus(() -> recurringItemService.create(environment.getId(), reader, request("Gym", "99.00", today)), 403);
    }

    @Test
    void linking_a_payment_moves_the_next_date_and_lists_it() {
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));
        TransactionResponse tx = expense("49.00", today);

        RecurringItemResponse linked = link(tx, item, null);

        assertThat(linked.getNextDate()).isEqualTo(today.plusMonths(1));
        assertThat(linked.getPayments()).hasSize(1);
        assertThat(linked.getPayments().get(0).getTransactionId()).isEqualTo(tx.getId());
        assertThat(transactionRepository.findById(tx.getId()).orElseThrow().getRecurringItem().getId()).isEqualTo(item.getId());
        assertThat(balance()).isEqualByComparingTo("951.00");
    }

    @Test
    void linking_the_same_payment_twice_does_not_skip_a_month() {
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));
        TransactionResponse tx = expense("49.00", today);
        link(tx, item, null);

        RecurringItemResponse again = link(tx, item, null);

        assertThat(again.getNextDate()).isEqualTo(today.plusMonths(1));
    }

    @Test
    void an_old_payment_linked_late_leaves_the_next_date_alone() {
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));
        TransactionResponse old = expense("49.00", today.minusMonths(3));

        RecurringItemResponse linked = link(old, item, null);

        assertThat(linked.getNextDate()).isEqualTo(today);
        assertThat(linked.getPayments()).hasSize(1);
    }

    @Test
    void auto_review_exact_marks_a_payment_of_the_same_amount_reviewed() {
        RecurringItemRequest request = request("Netflix", "49.00", today);
        request.setAutoReview(RecurringAutoReview.EXACT);
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request);
        TransactionResponse same = expense("49.00", today);
        TransactionResponse different = expense("55.00", today.plusDays(1));

        link(same, item, null);
        link(different, item, null);

        assertThat(transactionRepository.findById(same.getId()).orElseThrow().isReviewed()).isTrue();
        assertThat(transactionRepository.findById(different.getId()).orElseThrow().isReviewed()).isFalse();
    }

    @Test
    void unlinking_keeps_the_transaction_and_the_date() {
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));
        TransactionResponse tx = expense("49.00", today);
        link(tx, item, null);

        RecurringItemResponse unlinked = recurringItemService.unlink(environment.getId(), tx.getId(), user);

        assertThat(unlinked.getPayments()).isEmpty();
        assertThat(unlinked.getNextDate()).isEqualTo(today.plusMonths(1));
        assertThat(transactionRepository.findById(tx.getId()).orElseThrow().getRecurringItem()).isNull();
    }

    @Test
    void deleting_an_item_keeps_its_transactions() {
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request("Netflix", "49.00", today));
        TransactionResponse tx = expense("49.00", today);
        link(tx, item, null);

        recurringItemService.delete(environment.getId(), item.getId(), user);

        assertThat(recurringItemService.list(environment.getId(), user)).isEmpty();
        assertThat(transactionRepository.findById(tx.getId()).orElseThrow().getRecurringItem()).isNull();
        assertThat(balance()).isEqualByComparingTo("951.00");
    }

    @Test
    void bad_input_is_refused() {
        RecurringItemRequest zero = request("Gym", "99.00", today);
        zero.setFrequencyInterval(0);
        assertStatus(() -> recurringItemService.create(environment.getId(), user, zero), 400);

        RecurringItemRequest range = request("Gym", "99.00", today);
        range.setAmountMode(RecurringAmountMode.RANGE);
        range.setAmountMin(new BigDecimal("120"));
        range.setAmountMax(new BigDecimal("100"));
        assertStatus(() -> recurringItemService.create(environment.getId(), user, range), 400);

        RecurringItemRequest transfer = request("Savings", "99.00", today);
        transfer.setType(TransactionType.TRANSFER);
        assertStatus(() -> recurringItemService.create(environment.getId(), user, transfer), 400);
    }

    @Test
    void the_next_date_steps_by_the_frequency() {
        RecurringItemRequest request = request("Cleaner", "100.00", today);
        request.setFrequencyUnit(RecurringFrequencyUnit.WEEK);
        request.setFrequencyInterval(2);
        RecurringItemResponse item = recurringItemService.create(environment.getId(), user, request);

        RecurringItemResponse linked = link(expense("100.00", today), item, today.plusDays(1));

        assertThat(linked.getNextDate()).isEqualTo(today.plusWeeks(2));
    }

    private RecurringItemRequest request(String name, String amount, LocalDate nextDate) {
        RecurringItemRequest request = new RecurringItemRequest();
        request.setName(name);
        request.setAmount(new BigDecimal(amount));
        request.setNextDate(nextDate);
        return request;
    }

    private RecurringItemResponse link(TransactionResponse tx, RecurringItemResponse item, LocalDate paidOn) {
        LinkRecurringRequest request = new LinkRecurringRequest();
        request.setRecurringItemId(item.getId());
        request.setPaidOn(paidOn);
        return recurringItemService.link(environment.getId(), tx.getId(), user, request);
    }

    private TransactionResponse expense(String amount, LocalDate date) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(TransactionType.EXPENSE);
        request.setAmount(new BigDecimal(amount));
        request.setTransactionDate(date.atTime(10, 0).toInstant(ZoneOffset.UTC));
        request.setAccountId(checking.getId());
        request.setMerchant("Netflix " + amount + " " + date);
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private BigDecimal balance() {
        return accountRepository.findById(checking.getId()).orElseThrow().getBalance();
    }

    private User newUser(String sub) {
        return userRepository.save(User.builder()
                .displayName(sub).email(sub + "@example.com").authId(sub).status(UserStatus.ACTIVE).build());
    }

    private void member(Environment env, User u, EnvironmentRole role) {
        environmentMemberRepository.save(EnvironmentMember.builder().environment(env).user(u).role(role).build());
    }

    private static void assertStatus(Runnable call, int status) {
        assertThatThrownBy(call::run)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode().value()).isEqualTo(status));
    }
}
