package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.CatalogOverviewResponse;
import com.tigtech.persfinance.catalog.api.CountryOverviewResponse;
import com.tigtech.persfinance.catalog.api.CreateStoreRequest;
import com.tigtech.persfinance.catalog.application.CatalogOverviewService;
import com.tigtech.persfinance.catalog.application.CatalogStoreService;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.PlatformRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.api.AdminBankRequest;
import com.tigtech.persfinance.ledger.api.BankAdminResponse;
import com.tigtech.persfinance.ledger.application.BankAdminService;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * The admin area: banks an admin adds or fixes for every user, and a start page that shows per
 * country how complete the catalogue is and where users are.
 */
@SpringBootTest
@ActiveProfiles("test")
class AdminOverviewBanksIT {

    @Autowired private BankAdminService bankAdminService;
    @Autowired private CatalogOverviewService overviewService;
    @Autowired private CatalogStoreService storeService;
    @Autowired private BankRepository bankRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private User admin;
    private Environment environment;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = newUser("bank-user");
        admin = newUser("bank-admin");
        admin.setPlatformRole(PlatformRole.ADMIN);
        admin = userRepository.save(admin);
        environment = environmentRepository.save(Environment.builder()
                .name("Home").type(EnvironmentType.PERSONAL).baseCurrency("AOA").owner(user).build());
    }

    @Test
    void an_admin_adds_a_bank_that_starts_verified_and_counts_its_accounts() {
        BankAdminResponse created = bankAdminService.create(bank("Banco BAI", "ao", "aoa", "BAIPAOLU"), admin);
        account(created.getBank().getId());
        account(created.getBank().getId());

        BankAdminResponse listed = bankAdminService.list(null, "AO", admin).get(0);

        assertThat(created.getBank().isVerified()).isTrue();
        assertThat(created.getBank().getCountry()).isEqualTo("AO");
        assertThat(created.getBank().getDefaultCurrency()).isEqualTo("AOA");
        assertThat(created.getBank().getAcronym()).isNotBlank();
        assertThat(created.getBank().getExternalId()).isNotBlank();
        assertThat(listed.getAccounts()).isEqualTo(2);
        assertThat(bankAdminService.list("bai", null, admin)).hasSize(1);
        assertThat(bankAdminService.list(null, "PT", admin)).isEmpty();
    }

    @Test
    void a_bank_needs_a_country_valid_codes_and_no_twin() {
        bankAdminService.create(bank("Banco BAI", "AO", null, "BAIPAOLU"), admin);

        assertStatus(() -> bankAdminService.create(bank("BANCO BAI", "AO", null, null), admin), 409);
        assertStatus(() -> bankAdminService.create(bank("Other", "AO", null, "baipaolu"), admin), 409);
        assertStatus(() -> bankAdminService.create(bank("BFA", null, null, null), admin), 400);
        assertStatus(() -> bankAdminService.create(bank("BFA", "AO", "KZ", null), admin), 400);
        assertStatus(() -> bankAdminService.create(bank("BFA", "AO", null, "BFA"), admin), 400);
        assertStatus(() -> bankAdminService.create(bank("BFA", "AO", null, null), user), 403);
        assertThat(bankAdminService.create(bank("Banco BAI", "PT", null, null), admin).getBank().getCountry()).isEqualTo("PT");
    }

    @Test
    void an_admin_fixes_a_banks_name_country_and_currency() {
        UUID id = bankAdminService.create(bank("Millenium", "PT", "EUR", null), admin).getBank().getId();
        AdminBankRequest fix = new AdminBankRequest();
        fix.setFullName("Millennium Atlântico");
        fix.setCountry("AO");
        fix.setDefaultCurrency("AOA");
        fix.setLogoUrl("https://cdn.test/ma.png");

        BankAdminResponse fixed = bankAdminService.update(id, fix, admin);
        AdminBankRequest clear = new AdminBankRequest();
        clear.setLogoUrl("");

        assertThat(fixed.getBank().getFullName()).isEqualTo("Millennium Atlântico");
        assertThat(fixed.getBank().getCountry()).isEqualTo("AO");
        assertThat(fixed.getBank().getDefaultCurrency()).isEqualTo("AOA");
        assertThat(bankAdminService.update(id, clear, admin).getBank().getLogoUrl()).isNull();
        assertStatus(() -> bankAdminService.update(id, fix, user), 403);
    }

    @Test
    void the_overview_shows_each_country_with_the_most_users_first() {
        UUID bai = bankAdminService.create(bank("Banco BAI", "AO", "AOA", null), admin).getBank().getId();
        bankAdminService.create(bank("Caixa Geral", "PT", "EUR", null), admin);
        account(bai);
        CreateStoreRequest kero = store("Kero", "AO", "KERO");
        kero.setLogoUrl("https://cdn.test/kero.png");
        storeService.create(kero, admin);
        storeService.create(store("Shoprite", "AO", null), admin);
        storeService.create(store("Continente", "PT", "CONTINENTE"), admin);
        storeService.create(store("Pingo Doce", "PT", null), admin);
        storeService.create(store("Lidl", "PT", null), admin);

        CatalogOverviewResponse overview = overviewService.overview(admin);

        assertThat(overview.getCountries()).extracting(CountryOverviewResponse::getCountry).containsExactly("AO", "PT");
        CountryOverviewResponse angola = overview.getCountries().get(0);
        assertThat(angola.getStores()).isEqualTo(2);
        assertThat(angola.getStoresWithLogo()).isEqualTo(1);
        assertThat(angola.getStoresVerified()).isEqualTo(2);
        assertThat(angola.getRules()).isEqualTo(1);
        assertThat(angola.getBanks()).isEqualTo(1);
        assertThat(angola.getAccounts()).isEqualTo(1);
        assertThat(overview.getTotals().getStores()).isEqualTo(5);
        assertThat(overview.getTotals().getBanks()).isEqualTo(2);
        assertThat(overview.getTodo()).containsKeys("REPORTED", "MISSING_LOGO", "REVIEW_LOGO");
        assertStatus(() -> overviewService.overview(user), 403);
    }

    private static AdminBankRequest bank(String name, String country, String currency, String swift) {
        AdminBankRequest request = new AdminBankRequest();
        request.setFullName(name);
        request.setCountry(country);
        request.setDefaultCurrency(currency);
        request.setSwiftBic(swift);
        return request;
    }

    private static CreateStoreRequest store(String name, String country, String rule) {
        CreateStoreRequest request = new CreateStoreRequest();
        request.setFullName(name);
        request.setCountry(country);
        request.setPatterns(rule == null ? null : List.of(rule));
        return request;
    }

    private void account(UUID bankId) {
        accountRepository.save(Account.builder()
                .name("Account " + UUID.randomUUID()).currency("AOA").balance(BigDecimal.ZERO)
                .bank(bankRepository.findById(bankId).orElseThrow())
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
