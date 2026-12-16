package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.CreateMerchantPatternRequest;
import com.tigtech.persfinance.catalog.api.PaymentStoreBackfillResponse;
import com.tigtech.persfinance.catalog.application.PaymentStoreBackfill;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.catalog.api.CreateStoreRequest;
import com.tigtech.persfinance.catalog.api.StoreCountryResponse;
import com.tigtech.persfinance.catalog.api.MerchantPreviewResponse;
import com.tigtech.persfinance.catalog.api.MergeStoreRequest;
import com.tigtech.persfinance.catalog.api.StoreAdminResponse;
import com.tigtech.persfinance.catalog.application.CatalogStoreService;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.PlatformRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest;
import com.tigtech.persfinance.ledger.application.TransactionService;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import com.tigtech.persfinance.support.TestDatabase;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Payments that arrived before an admin knew their store are linked to it afterwards, by the
 * same rules as a new payment, without touching payments that already have a store.
 */
@SpringBootTest
@ActiveProfiles("test")
class PaymentStoreBackfillIT {

    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private CatalogStoreService storeService;
    @Autowired private PaymentStoreBackfill backfill;
    @Autowired private StoreRepository storeRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private BankRepository bankRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private User admin;
    private Environment environment;
    private Account checking;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = newUser("backfill-user");
        admin = newUser("backfill-admin");
        admin.setPlatformRole(PlatformRole.ADMIN);
        admin = userRepository.save(admin);
        environment = environmentRepository.save(Environment.builder()
                .name("Home").type(EnvironmentType.PERSONAL).baseCurrency("PLN").owner(user).build());
        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(environment).user(user).role(EnvironmentRole.ADMIN).build());
        checking = account("Checking", bank("pl-bank", "PL"));
    }

    @Test
    void old_payments_are_linked_once_an_admin_adds_a_rule_or_verifies_a_store() {
        TransactionResponse zabkaPayment = expense("ZABKA Z7180 K.1", "12.50", "2026-11-03T10:00:00Z");
        TransactionResponse biedronkaPayment = expense("BIEDRONKA 4411 WARSZAWA", "30.00", "2026-11-04T10:00:00Z");
        TransactionResponse kioskPayment = expense("KIOSK RUCH 0042", "5.00", "2026-11-05T10:00:00Z");
        TransactionResponse unknown = expense("PIEKARNIA NOWA 12", "7.00", "2026-11-06T10:00:00Z");
        assertThat(zabkaPayment.getStoreId()).isNull();

        Store zabka = store("Żabka");
        storeService.addPattern(zabka.getId(), pattern("ZABKA"), admin);
        Store biedronka = store("Biedronka");
        biedronka.setVerified(true);
        storeRepository.save(biedronka);
        store("Kiosk Ruch");
        long stores = storeRepository.count();

        PaymentStoreBackfillResponse result = backfill.run(admin);

        assertThat(result.getChecked()).isEqualTo(4);
        assertThat(result.getLinked()).isEqualTo(2);
        assertThat(result.getRenamed()).isEqualTo(2);
        assertThat(result.getStores()).isEqualTo(2);
        assertLinked(zabkaPayment, zabka, "Żabka", "ZABKA Z7180 K.1");
        assertLinked(biedronkaPayment, biedronka, "Biedronka", "BIEDRONKA 4411 WARSZAWA");
        assertThat(invoiceRepository.findFirstByTransactionId(kioskPayment.getId())).isEmpty();
        assertThat(invoiceRepository.findFirstByTransactionId(unknown.getId())).isEmpty();
        assertThat(transactionRepository.findById(kioskPayment.getId()).orElseThrow().getMerchant()).isEqualTo("KIOSK RUCH 0042");
        assertThat(storeRepository.count()).isEqualTo(stores);

        // The same notification sent again still finds the renamed payment.
        assertThat(expense("ZABKA Z7180 K.1", "12.50", "2026-11-03T10:00:00Z").getId()).isEqualTo(zabkaPayment.getId());
        // A second run has nothing left to link.
        assertThat(backfill.run(admin).getLinked()).isZero();
    }

    @Test
    void payments_with_a_store_deleted_payments_and_name_clashes_are_respected() {
        Store zabka = store("Żabka");
        Store other = store("Corner Shop");
        TransactionResponse chosen = expense("ZABKA Z1 K.1", "3.00", "2026-11-01T10:00:00Z");
        transactionService.updateTransactionDetails(environment.getId(), chosen.getId(), user, details("Corner Shop"));
        TransactionResponse deleted = expense("ZABKA Z2 K.1", "4.00", "2026-11-02T10:00:00Z");
        transactionService.softDeleteTransaction(environment.getId(), deleted.getId());
        // Same account, amount and time as a payment already showing the store's name.
        TransactionResponse named = expense("Żabka", "9.99", "2026-11-03T10:00:00Z");
        TransactionResponse twin = expense("ZABKA Z3 K.1", "9.99", "2026-11-03T10:00:00Z");
        storeService.addPattern(zabka.getId(), pattern("ZABKA"), admin);

        backfill.run(admin);

        assertThat(invoiceRepository.findFirstByTransactionId(chosen.getId()).orElseThrow().getStore().getId()).isEqualTo(other.getId());
        assertThat(invoiceRepository.findFirstByTransactionId(deleted.getId())).isEmpty();
        assertThat(invoiceRepository.findFirstByTransactionId(named.getId()).orElseThrow().getStore().getId()).isEqualTo(zabka.getId());
        Transaction kept = transactionRepository.findById(twin.getId()).orElseThrow();
        assertThat(invoiceRepository.findFirstByTransactionId(twin.getId()).orElseThrow().getStore().getId()).isEqualTo(zabka.getId());
        assertThat(kept.getMerchant()).isEqualTo("ZABKA Z3 K.1");
    }

    @Test
    void only_admins_run_it() {
        assertStatus(() -> backfill.run(user), 403);
    }

    private void assertLinked(TransactionResponse payment, Store store, String merchant, String bankText) {
        Transaction tx = transactionRepository.findById(payment.getId()).orElseThrow();
        assertThat(tx.getMerchant()).isEqualTo(merchant);
        assertThat(tx.getMerchantRaw()).isEqualTo(bankText);
        assertThat(tx.getStatus()).isEqualTo(TransactionStatus.POSTED);
        assertThat(invoiceRepository.findFirstByTransactionId(tx.getId()).orElseThrow().getStore().getId()).isEqualTo(store.getId());
    }

    private TransactionResponse expense(String merchant, String amount, String when) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(TransactionType.EXPENSE);
        request.setAmount(new BigDecimal(amount));
        request.setTransactionDate(Instant.parse(when));
        request.setAccountId(checking.getId());
        request.setMerchant(merchant);
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private static UpdateTransactionDetailsRequest details(String merchant) {
        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setMerchant(merchant);
        return request;
    }

    private Store store(String name) {
        return storeRepository.save(Store.builder()
                .externalId(name.toLowerCase().replaceAll("[^a-z]+", "-") + UUID.randomUUID().toString().substring(0, 6))
                .fullName(name).build());
    }

    private static CreateMerchantPatternRequest pattern(String text) {
        CreateMerchantPatternRequest request = new CreateMerchantPatternRequest();
        request.setPattern(text);
        return request;
    }

    private Bank bank(String id, String country) {
        return bankRepository.save(Bank.builder().externalId(id).fullName(id).country(country).build());
    }

    private Account account(String name, Bank bank) {
        return accountRepository.save(Account.builder()
                .name(name).currency("PLN").balance(new BigDecimal("1000.00")).bank(bank)
                .accountType(AccountType.CHECKING).category(AccountCategory.DEPOSITORY)
                .environment(environment).build());
    }

    private User newUser(String sub) {
        return userRepository.save(User.builder()
                .displayName(sub).email(sub + "@example.com").authId(sub).status(UserStatus.ACTIVE).build());
    }

    private static void assertStatus(Executable call, int status) {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, call);
        assertThat(ex.getStatusCode().value()).isEqualTo(status);
    }
}
