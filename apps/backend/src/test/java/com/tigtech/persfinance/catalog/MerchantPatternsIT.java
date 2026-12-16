package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.CreateMerchantPatternRequest;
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
 * Admin rules map bank text to the right store (with the bank's country), and a duplicate store
 * can be folded into the right one without losing its payments.
 */
@SpringBootTest
@ActiveProfiles("test")
class MerchantPatternsIT {

    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private CatalogStoreService storeService;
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
        user = newUser("pattern-user");
        admin = newUser("pattern-admin");
        admin.setPlatformRole(PlatformRole.ADMIN);
        admin = userRepository.save(admin);
        environment = environmentRepository.save(Environment.builder()
                .name("Home").type(EnvironmentType.PERSONAL).baseCurrency("PLN").owner(user).build());
        member(user);
        checking = account("Checking", null);
    }

    @Test
    void a_rule_sends_bank_text_to_its_store_whatever_the_store_is_called() {
        Store zabka = store("Żabka");
        storeService.addPattern(zabka.getId(), pattern("ZABKA", null), admin);

        TransactionResponse tx = rename(expense("x", checking, Instant.now()), "ZABKA Z0412 K.2");

        assertThat(tx.getMerchant()).isEqualTo("Żabka");
        assertThat(tx.getStoreId()).isEqualTo(zabka.getId());
    }

    @Test
    void the_rule_for_the_banks_country_wins() {
        Store polish = store("Lidl Polska");
        Store german = store("Lidl Deutschland");
        storeService.addPattern(polish.getId(), pattern("LIDL", "PL"), admin);
        storeService.addPattern(german.getId(), pattern("LIDL", "DE"), admin);
        Account berlin = account("Berlin", bank("de-bank", "DE"));
        Account warsaw = account("Warsaw", bank("pl-bank", "PL"));

        assertThat(rename(expense("x", berlin, Instant.now()), "LIDL 123 BERLIN").getStoreId()).isEqualTo(german.getId());
        assertThat(rename(expense("y", warsaw, Instant.now()), "LIDL 123 WARSZAWA").getStoreId()).isEqualTo(polish.getId());
    }

    @Test
    void a_new_store_takes_the_country_of_the_bank() {
        Account warsaw = account("Warsaw", bank("pl-bank", "PL"));

        TransactionResponse tx = rename(expense("x", warsaw, Instant.now()), "Piekarnia Nowa");

        assertThat(storeRepository.findById(tx.getStoreId()).orElseThrow().getCountry()).isEqualTo("PL");
    }

    @Test
    void only_admins_manage_rules_and_a_rule_is_not_added_twice() {
        Store zabka = store("Żabka");

        assertStatus(() -> storeService.addPattern(zabka.getId(), pattern("ZABKA", null), user), 403);
        storeService.addPattern(zabka.getId(), pattern("ZABKA", null), admin);
        assertStatus(() -> storeService.addPattern(zabka.getId(), pattern("zabka", null), admin), 409);
        assertStatus(() -> storeService.addPattern(zabka.getId(), pattern("Z", null), admin), 400);
        assertStatus(() -> storeService.addPattern(zabka.getId(), pattern("ZABKA", "Poland"), admin), 400);
        assertThat(storeService.addPattern(zabka.getId(), pattern("ZABKA", "pl"), admin).getCountry()).isEqualTo("PL");
    }

    @Test
    void the_test_box_shows_the_store_or_the_name_of_a_new_one_and_changes_nothing() {
        Store zabka = store("Żabka");
        storeService.addPattern(zabka.getId(), pattern("ZABKA", null), admin);
        long stores = storeRepository.count();

        MerchantPreviewResponse known = storeService.preview("ZABKA Z7180 K.1", null, admin);
        MerchantPreviewResponse unknown = storeService.preview("ROSSMANN NR.5 GDANSK", null, admin);

        assertThat(known.getStore().getId()).isEqualTo(zabka.getId());
        assertThat(unknown.getStore()).isNull();
        assertThat(unknown.getNewStoreName()).isNotBlank();
        assertThat(storeRepository.count()).isEqualTo(stores);
    }

    @Test
    void merging_moves_payments_spellings_and_rules_to_the_store_that_stays() {
        Store zabka = store("Zabka");
        Store duplicate = store("Zabka Express");
        storeService.addPattern(duplicate.getId(), pattern("ZABKA EXP", null), admin);
        TransactionResponse tx = rename(expense("x", checking, Instant.now()), "Zabka Express");
        assertThat(tx.getStoreId()).isEqualTo(duplicate.getId());

        StoreAdminResponse kept = storeService.merge(duplicate.getId(), merge(zabka.getId()), admin);

        assertThat(storeRepository.findById(duplicate.getId())).isEmpty();
        assertThat(kept.getPayments()).isEqualTo(1);
        assertThat(kept.getAliases()).contains("Zabka Express");
        assertThat(kept.getPatterns()).extracting(p -> p.getPattern()).contains("ZABKA EXP");
        assertThat(transactionRepository.findById(tx.getId()).orElseThrow().getMerchant()).isEqualTo("Zabka");
        assertThat(rename(expense("y", checking, Instant.now()), "Zabka Express").getStoreId()).isEqualTo(zabka.getId());
    }

    @Test
    void a_payment_keeps_its_name_when_the_new_one_would_clash_with_an_identical_payment() {
        Store zabka = store("Zabka");
        Store duplicate = store("Zabka Express");
        Instant when = Instant.parse("2026-12-01T10:00:00Z");
        rename(expense("a", checking, when), "Zabka");
        TransactionResponse twin = rename(expense("b", checking, when), "Zabka Express");

        storeService.merge(duplicate.getId(), merge(zabka.getId()), admin);

        assertThat(transactionRepository.findById(twin.getId()).orElseThrow().getMerchant()).isEqualTo("Zabka Express");
        assertThat(invoiceRepository.findFirstByTransactionId(twin.getId()).orElseThrow().getStore().getId())
                .isEqualTo(zabka.getId());
    }

    @Test
    void the_same_bank_notification_sent_again_after_a_rename_is_not_a_new_payment() {
        Instant when = Instant.parse("2026-12-02T10:00:00Z");
        TransactionResponse first = expense("ZABKA Z7180 K.1", checking, when);
        assertThat(rename(first, "Zabka").getMerchant()).isEqualTo("Zabka");

        TransactionResponse again = expense("ZABKA Z7180 K.1", checking, when);

        assertThat(again.getId()).isEqualTo(first.getId());
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
    }

    @Test
    void a_notification_that_matches_a_rule_arrives_already_linked() {
        Store zabka = store("Żabka");
        storeService.addPattern(zabka.getId(), pattern("ZABKA", null), admin);
        Instant when = Instant.parse("2026-12-03T10:00:00Z");

        TransactionResponse tx = expense("ZABKA Z7180 K.1", checking, when);

        assertThat(tx.getMerchant()).isEqualTo("Żabka");
        assertThat(tx.getMerchantRaw()).isEqualTo("ZABKA Z7180 K.1");
        assertThat(tx.getStoreId()).isEqualTo(zabka.getId());
        assertThat(expense("ZABKA Z7180 K.1", checking, when).getId()).isEqualTo(tx.getId());
        assertThat(transactionRepository.findAllByEnvironmentIdAndParentIsNull(environment.getId())).hasSize(1);
    }

    @Test
    void a_notification_links_to_a_verified_store_but_not_to_one_only_a_user_named() {
        Store biedronka = store("Biedronka");
        Store kiosk = store("Kiosk Ruch");
        biedronka.setVerified(true);
        storeRepository.save(biedronka);

        TransactionResponse verified = expense("BIEDRONKA 4411 WARSZAWA", checking, Instant.now());
        TransactionResponse unverified = expense("KIOSK RUCH 0042", checking, Instant.now());

        assertThat(verified.getMerchant()).isEqualTo("Biedronka");
        assertThat(verified.getStoreId()).isEqualTo(biedronka.getId());
        assertThat(unverified.getMerchant()).isEqualTo("KIOSK RUCH 0042");
        assertThat(unverified.getStoreId()).isNull();
        assertThat(storeRepository.findById(kiosk.getId())).isPresent();
    }

    @Test
    void a_notification_with_no_trusted_store_creates_no_store() {
        long stores = storeRepository.count();

        TransactionResponse tx = expense("PIEKARNIA NOWA 12", checking, Instant.now());

        assertThat(tx.getMerchant()).isEqualTo("PIEKARNIA NOWA 12");
        assertThat(tx.getStoreId()).isNull();
        assertThat(storeRepository.count()).isEqualTo(stores);
    }

    @Test
    void an_admin_adds_a_store_ahead_of_payments_and_the_first_payment_arrives_linked() {
        StoreAdminResponse created = storeService.create(newStore("Pingo Doce", "PT", "PINGO DOCE"), admin);
        Account lisbon = account("Lisbon", bank("pt-bank", "PT"));

        TransactionResponse tx = expense("PINGO DOCE LISBOA 123", lisbon, Instant.now());

        assertThat(created.getStore().isVerified()).isTrue();
        assertThat(created.getStore().getCountry()).isEqualTo("PT");
        assertThat(created.getStore().getAcronym()).isNotBlank();
        assertThat(created.getPatterns()).extracting(p -> p.getCountry()).containsExactly("PT");
        assertThat(tx.getMerchant()).isEqualTo("Pingo Doce");
        assertThat(tx.getStoreId()).isEqualTo(created.getStore().getId());
    }

    @Test
    void a_store_is_not_added_twice_in_the_same_country_and_only_admins_add_stores() {
        storeService.create(newStore("Shoprite", "AO", null), admin);

        assertStatus(() -> storeService.create(newStore("SHOPRITE", "AO", null), admin), 409);
        assertThat(storeService.create(newStore("Shoprite", "PT", null), admin).getStore().getCountry()).isEqualTo("PT");
        assertStatus(() -> storeService.create(newStore("Kero", "AO", null), user), 403);
        assertStatus(() -> storeService.create(newStore("Kero", "Angola", null), admin), 400);
        assertStatus(() -> storeService.create(newStore(" ", "AO", null), admin), 400);
    }

    @Test
    void a_store_whose_rule_already_exists_is_not_added_at_all() {
        storeService.create(newStore("Kero", "AO", "KERO"), admin);
        long stores = storeRepository.count();

        assertStatus(() -> storeService.create(newStore("Kero Gika", "AO", "KERO"), admin), 409);
        assertThat(storeRepository.count()).isEqualTo(stores);
    }

    @Test
    void stores_can_be_listed_by_country() {
        storeService.create(newStore("Kero", "AO", null), admin);
        storeService.create(newStore("Shoprite", "AO", null), admin);
        storeService.create(newStore("Continente", "PT", null), admin);
        store("No Country Shop");

        assertThat(storeService.search("", "AO", admin)).extracting(d -> d.getStore().getFullName())
                .containsExactlyInAnyOrder("Kero", "Shoprite");
        assertThat(storeService.search("", "-", admin)).extracting(d -> d.getStore().getFullName())
                .containsExactly("No Country Shop");
        assertThat(storeService.countries(admin)).extracting(StoreCountryResponse::getCountry, StoreCountryResponse::getStores)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("AO", 2L), org.assertj.core.groups.Tuple.tuple("PT", 1L),
                        org.assertj.core.groups.Tuple.tuple(null, 1L));
    }

    @Test
    void a_store_cannot_merge_into_itself_and_only_admins_merge() {
        Store zabka = store("Zabka");
        Store other = store("Other");

        assertStatus(() -> storeService.merge(zabka.getId(), merge(zabka.getId()), admin), 400);
        assertStatus(() -> storeService.merge(other.getId(), merge(zabka.getId()), user), 403);
        assertStatus(() -> storeService.merge(other.getId(), merge(UUID.randomUUID()), admin), 404);
    }

    private TransactionResponse expense(String merchant, Account account, Instant when) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(TransactionType.EXPENSE);
        request.setAmount(new BigDecimal("12.50"));
        request.setTransactionDate(when);
        request.setAccountId(account.getId());
        request.setMerchant(merchant);
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private TransactionResponse rename(TransactionResponse tx, String name) {
        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setMerchant(name);
        return transactionService.updateTransactionDetails(environment.getId(), tx.getId(), user, request);
    }

    private Store store(String name) {
        return storeRepository.save(Store.builder()
                .externalId(name.toLowerCase().replaceAll("[^a-z]+", "-") + UUID.randomUUID().toString().substring(0, 6))
                .fullName(name).build());
    }

    private static CreateMerchantPatternRequest pattern(String text, String country) {
        CreateMerchantPatternRequest request = new CreateMerchantPatternRequest();
        request.setPattern(text);
        request.setCountry(country);
        return request;
    }

    private static CreateStoreRequest newStore(String name, String country, String rule) {
        CreateStoreRequest request = new CreateStoreRequest();
        request.setFullName(name);
        request.setCountry(country);
        request.setPatterns(rule == null ? null : List.of(rule));
        return request;
    }

    private static MergeStoreRequest merge(UUID into) {
        MergeStoreRequest request = new MergeStoreRequest();
        request.setIntoStoreId(into);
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

    private void member(User u) {
        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(environment).user(u).role(EnvironmentRole.ADMIN).build());
    }

    private static void assertStatus(Executable call, int status) {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, call);
        assertThat(ex.getStatusCode().value()).isEqualTo(status);
    }
}
