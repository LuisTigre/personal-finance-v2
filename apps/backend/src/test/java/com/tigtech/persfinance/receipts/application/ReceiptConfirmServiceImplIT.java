package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.application.ReceiptConfirmService;
import com.tigtech.persfinance.ledger.application.TransactionService;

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
import com.tigtech.persfinance.receipts.api.ConfirmReceiptItem;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptRequest;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptResponse;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.TransactionDetailsResponse;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class ReceiptConfirmServiceImplIT {

    @Autowired
    private ReceiptConfirmService receiptConfirmService;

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

    private User user;
    private Environment environment;
    private Account account;
    private Category groceries;

    @BeforeEach
    void setup() {
        transactionRepository.deleteAll();
        accountRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        user = userRepository.save(User.builder()
                .displayName("Receipt Owner")
                .email("receipts@example.com")
                .authId("receipt-owner-sub")
                .status(UserStatus.ACTIVE)
                .build());

        environment = environmentRepository.save(Environment.builder()
                .name("Receipt Workspace")
                .type(EnvironmentType.PERSONAL)
                .baseCurrency("PLN")
                .owner(user)
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(environment)
                .user(user)
                .role(EnvironmentRole.ADMIN)
                .build());

        account = accountRepository.save(Account.builder()
                .name("Revolut")
                .currency("PLN")
                .balance(new BigDecimal("500.00"))
                .accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY)
                .environment(environment)
                .build());

        groceries = categoryRepository.save(Category.builder()
                .name("Groceries")
                .type(TransactionType.EXPENSE)
                .environment(environment)
                .active(true)
                .build());
    }

    @Test
    void confirm_updates_pre_registered_expense_matched_by_merchant_amount_account_and_invoice_time() {
        Instant invoiceTime = Instant.parse("2026-11-30T21:05:45.579Z");

        CreateTransactionRequest preRegister = new CreateTransactionRequest();
        preRegister.setAccountId(account.getId());
        preRegister.setType(TransactionType.EXPENSE);
        preRegister.setAmount(new BigDecimal("10.38"));
        preRegister.setCurrency("PLN");
        preRegister.setTransactionDate(invoiceTime);
        preRegister.setMerchant("ZABKA Z7180 K.2");
        TransactionResponse uploaded = transactionService.createTransaction(environment.getId(), user, preRegister);
        BigDecimal balanceAfterUpload = accountRepository.findById(account.getId()).orElseThrow().getBalance();

        ConfirmReceiptRequest confirm = ConfirmReceiptRequest.builder()
                .accountId(account.getId())
                .transactionDate(Instant.parse("2026-11-30T22:05:45.579+01:00"))
                .merchant("  zabka z7180 k.2 ")
                .description("pre-registered invoice")
                .totalAmount(new BigDecimal("10.380"))
                .currency("PLN")
                .items(List.of(
                        ConfirmReceiptItem.builder()
                                .name("HIT MARKTIZ Chocolate Cookies")
                                .amount(new BigDecimal("6.80"))
                                .quantity(new BigDecimal("1"))
                                .unitPrice(new BigDecimal("6.80"))
                                .categoryId(groceries.getId())
                                .lineType("item")
                                .build(),
                        ConfirmReceiptItem.builder()
                                .name("Premium XXL Kaiser Roll 75g")
                                .amount(new BigDecimal("3.58"))
                                .quantity(new BigDecimal("6"))
                                .unitPrice(new BigDecimal("0.69"))
                                .categoryId(groceries.getId())
                                .lineType("item")
                                .build()
                ))
                .build();

        ConfirmReceiptResponse response = receiptConfirmService.confirm(environment.getId(), user, confirm);

        assertThat(response.getTransactionId()).isEqualTo(uploaded.getId());
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);

        TransactionDetailsResponse details = transactionService.getTransactionDetails(
                environment.getId(), uploaded.getId());
        assertThat(details.getTransaction().getId()).isEqualTo(uploaded.getId());
        assertThat(details.getTransaction().isItemized()).isTrue();
        assertThat(details.getTransaction().getItemCount()).isEqualTo(2);
        assertThat(details.getTransaction().getDescription()).isEqualTo("pre-registered invoice");
        assertThat(details.getItems()).extracting("name")
                .containsExactly("HIT MARKTIZ Chocolate Cookies", "Premium XXL Kaiser Roll 75g");
        assertThat(accountRepository.findById(account.getId()).orElseThrow().getBalance())
                .isEqualByComparingTo(balanceAfterUpload);
    }

    @Test
    void confirm_allows_a_time_shifted_duplicate_and_does_not_reuse_the_original() {
        Instant originalTime = Instant.parse("2026-11-30T21:05:45.579Z");
        Instant shiftedTime = Instant.parse("2026-11-30T21:06:45.579Z");

        CreateTransactionRequest original = new CreateTransactionRequest();
        original.setAccountId(account.getId());
        original.setType(TransactionType.EXPENSE);
        original.setAmount(new BigDecimal("10.38"));
        original.setCurrency("PLN");
        original.setTransactionDate(originalTime);
        original.setMerchant("ZABKA Z7180 K.2");
        TransactionResponse first = transactionService.createTransaction(environment.getId(), user, original);

        ConfirmReceiptRequest shifted = ConfirmReceiptRequest.builder()
                .accountId(account.getId())
                .transactionDate(shiftedTime)
                .merchant("ZABKA Z7180 K.2")
                .totalAmount(new BigDecimal("10.38"))
                .currency("PLN")
                .items(List.of(
                        ConfirmReceiptItem.builder()
                                .name("Cookies")
                                .amount(new BigDecimal("10.38"))
                                .quantity(BigDecimal.ONE)
                                .unitPrice(new BigDecimal("10.38"))
                                .categoryId(groceries.getId())
                                .lineType("item")
                                .build()
                ))
                .build();

        ConfirmReceiptResponse created = receiptConfirmService.confirm(environment.getId(), user, shifted);
        assertThat(created.getTransactionId()).isNotEqualTo(first.getId());
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(2);
    }

    @Test
    void confirm_does_not_create_when_a_matching_deleted_parent_exists() {
        Instant invoiceTime = Instant.parse("2026-11-30T21:05:45.579Z");

        CreateTransactionRequest preRegister = new CreateTransactionRequest();
        preRegister.setAccountId(account.getId());
        preRegister.setType(TransactionType.EXPENSE);
        preRegister.setAmount(new BigDecimal("10.38"));
        preRegister.setCurrency("PLN");
        preRegister.setTransactionDate(invoiceTime);
        preRegister.setMerchant("ZABKA Z7180 K.2");
        TransactionResponse uploaded = transactionService.createTransaction(environment.getId(), user, preRegister);
        transactionService.softDeleteTransaction(environment.getId(), uploaded.getId());

        ConfirmReceiptRequest confirm = ConfirmReceiptRequest.builder()
                .accountId(account.getId())
                .transactionDate(invoiceTime)
                .merchant("ZABKA Z7180 K.2")
                .totalAmount(new BigDecimal("10.38"))
                .currency("PLN")
                .items(List.of(
                        ConfirmReceiptItem.builder()
                                .name("Cookies")
                                .amount(new BigDecimal("10.38"))
                                .quantity(BigDecimal.ONE)
                                .unitPrice(new BigDecimal("10.38"))
                                .categoryId(groceries.getId())
                                .lineType("item")
                                .build()
                ))
                .build();

        assertThatThrownBy(() -> receiptConfirmService.confirm(environment.getId(), user, confirm))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode().value()).isEqualTo(409));

        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
        assertThat(transactionRepository.findById(uploaded.getId()).orElseThrow().getStatus())
                .isEqualTo(TransactionStatus.DELETED);
    }
    @Test
    void confirm_with_a_client_ref_itemizes_the_transaction_created_with_that_key() {
        java.util.UUID clientRef = java.util.UUID.randomUUID();
        CreateTransactionRequest capture = new CreateTransactionRequest();
        capture.setAccountId(account.getId());
        capture.setType(TransactionType.EXPENSE);
        capture.setAmount(new BigDecimal("3.54"));
        capture.setCurrency("PLN");
        capture.setTransactionDate(Instant.parse("2026-12-04T10:15:32.000Z"));
        capture.setMerchant("SPAR/INTERSPAR");
        capture.setClientRef(clientRef);
        TransactionResponse created = transactionService.createTransaction(environment.getId(), user, capture);

        // No existingTransactionId and a different time: the key alone finds it.
        ConfirmReceiptResponse response = receiptConfirmService.confirm(environment.getId(), user,
                receipt(clientRef, Instant.parse("2026-12-04T10:15:32.000Z")));

        assertThat(response.getTransactionId()).isEqualTo(created.getId());
        assertThat(transactionRepository.findById(created.getId()).orElseThrow().isItemized()).isTrue();
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
    }

    @Test
    void create_after_confirm_with_the_same_client_ref_returns_the_itemized_transaction() {
        java.util.UUID clientRef = java.util.UUID.randomUUID();
        ConfirmReceiptResponse confirmed = receiptConfirmService.confirm(environment.getId(), user,
                receipt(clientRef, Instant.parse("2026-12-04T10:15:32.000Z")));
        BigDecimal balanceAfterConfirm = accountRepository.findById(account.getId()).orElseThrow().getBalance();

        CreateTransactionRequest lateCapture = new CreateTransactionRequest();
        lateCapture.setAccountId(account.getId());
        lateCapture.setType(TransactionType.EXPENSE);
        lateCapture.setAmount(new BigDecimal("3.54"));
        lateCapture.setCurrency("PLN");
        lateCapture.setTransactionDate(Instant.parse("2026-12-04T10:15:32.000Z"));
        lateCapture.setMerchant("SPAR/INTERSPAR");
        lateCapture.setClientRef(clientRef);
        TransactionResponse again = transactionService.createTransaction(environment.getId(), user, lateCapture);

        assertThat(again.getId()).isEqualTo(confirmed.getTransactionId());
        assertThat(again.isItemized()).isTrue();
        assertThat(again.getItemCount()).isEqualTo(1);
        assertThat(again.getClientRef()).isEqualTo(clientRef);
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
        assertThat(accountRepository.findById(account.getId()).orElseThrow().getBalance())
                .isEqualByComparingTo(balanceAfterConfirm);
    }

    private ConfirmReceiptRequest receipt(java.util.UUID clientRef, Instant when) {
        return ConfirmReceiptRequest.builder()
                .accountId(account.getId())
                .clientRef(clientRef)
                .transactionDate(when)
                .merchant("SPAR/INTERSPAR")
                .totalAmount(new BigDecimal("3.54"))
                .currency("PLN")
                .items(List.of(
                        ConfirmReceiptItem.builder()
                                .name("Woda mineralna")
                                .amount(new BigDecimal("3.54"))
                                .quantity(BigDecimal.ONE)
                                .unitPrice(new BigDecimal("3.54"))
                                .categoryId(groceries.getId())
                                .lineType("item")
                                .build()
                ))
                .build();
    }
}
