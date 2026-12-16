package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.application.CatalogAdminService;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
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
import com.tigtech.persfinance.ledger.api.UpdateBankRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest;
import com.tigtech.persfinance.ledger.application.BankService;
import com.tigtech.persfinance.ledger.application.TransactionService;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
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
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * The shared catalogue: transactions keep the merchant as the bank gave it, and a store or bank
 * an admin verified keeps its badge and logo for everyone else.
 */
@SpringBootTest
@ActiveProfiles("test")
class MerchantCatalogIT {

    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private CatalogAdminService catalogAdminService;
    @Autowired private BankService bankService;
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
        user = newUser("catalog-user");
        admin = newUser("catalog-admin");
        admin.setPlatformRole(PlatformRole.ADMIN);
        admin = userRepository.save(admin);
        environment = environmentRepository.save(Environment.builder()
                .name("Home").type(EnvironmentType.PERSONAL).baseCurrency("PLN").owner(user).build());
        member(user);
        member(admin);
        checking = accountRepository.save(Account.builder()
                .name("Checking").currency("PLN").balance(new BigDecimal("1000.00"))
                .accountType(AccountType.CHECKING).category(AccountCategory.DEPOSITORY)
                .environment(environment).build());
    }

    @Test
    void a_new_transaction_keeps_the_merchant_as_the_bank_sent_it() {
        TransactionResponse tx = expense("ZABKA Z7180 K.1");

        assertThat(tx.getMerchantRaw()).isEqualTo("ZABKA Z7180 K.1");
        assertThat(tx.isMerchantVerified()).isFalse();
    }

    @Test
    void renaming_changes_the_shown_name_but_never_the_original() {
        TransactionResponse tx = expense("ZABKA Z7180 K.1");

        TransactionResponse renamed = rename(tx, "Zabka", user, null);
        TransactionResponse again = rename(renamed, "Zabka Shop", user, null);

        assertThat(renamed.getMerchant()).isEqualTo("Zabka");
        assertThat(renamed.getStoreId()).isNotNull();
        assertThat(again.getMerchantRaw()).isEqualTo("ZABKA Z7180 K.1");
    }

    @Test
    void an_older_row_without_an_original_keeps_its_bank_name_on_first_rename() {
        TransactionResponse tx = expense("BIEDRONKA 4411 WARSZAWA");
        Transaction row = transactionRepository.findById(tx.getId()).orElseThrow();
        row.setMerchantRaw(null);
        transactionRepository.save(row);

        TransactionResponse renamed = rename(tx, "Biedronka", user, null);

        assertThat(renamed.getMerchantRaw()).isEqualTo("BIEDRONKA 4411 WARSZAWA");
    }

    @Test
    void anyone_may_set_the_logo_of_a_store_that_is_not_verified() {
        TransactionResponse tx = rename(expense("ZABKA Z7180"), "Zabka", user, "https://example.com/zabka.png");

        assertThat(tx.getMerchantLogoUrl()).isEqualTo("https://example.com/zabka.png");
    }

    @Test
    void a_verified_store_keeps_its_logo_for_users_but_not_for_admins() {
        TransactionResponse tx = rename(expense("ZABKA Z7180"), "Zabka", user, "https://example.com/zabka.png");
        catalogAdminService.verifyStore(tx.getStoreId(), true, admin);

        assertStatus(() -> rename(tx, "Zabka", user, "https://example.com/other.png"), 403);
        TransactionResponse same = rename(tx, "Zabka", user, "https://example.com/zabka.png");
        assertThat(same.isMerchantVerified()).isTrue();
        TransactionResponse noLogo = rename(tx, "Zabka", user, null);
        assertThat(noLogo.getMerchantLogoUrl()).isEqualTo("https://example.com/zabka.png");

        TransactionResponse byAdmin = rename(tx, "Zabka", admin, "https://example.com/official.png");
        assertThat(byAdmin.getMerchantLogoUrl()).isEqualTo("https://example.com/official.png");
    }

    @Test
    void only_an_admin_can_verify() {
        TransactionResponse tx = rename(expense("ZABKA Z7180"), "Zabka", user, null);
        Bank bank = bank();

        assertStatus(() -> catalogAdminService.verifyStore(tx.getStoreId(), true, user), 403);
        assertStatus(() -> bankService.setVerified(bank.getId(), true, user), 403);
        assertThat(bankService.setVerified(bank.getId(), true, admin).isVerified()).isTrue();
    }

    @Test
    void a_verified_bank_keeps_its_logo_for_users() {
        Bank bank = bank();
        UpdateBankRequest logo = new UpdateBankRequest();
        logo.setLogoUrl("https://example.com/bank.png");
        assertThat(bankService.updateBank(bank.getId(), logo, user).getLogoUrl()).isEqualTo("https://example.com/bank.png");

        bankService.setVerified(bank.getId(), true, admin);
        UpdateBankRequest other = new UpdateBankRequest();
        other.setLogoUrl("https://example.com/fake.png");

        assertStatus(() -> bankService.updateBank(bank.getId(), other, user), 403);
        assertThat(bankService.updateBank(bank.getId(), logo, user).isVerified()).isTrue();
        assertThat(bankService.updateBank(bank.getId(), other, admin).getLogoUrl()).isEqualTo("https://example.com/fake.png");
    }

    @Test
    void listed_emails_are_promoted_at_startup_only_when_one_account_holds_them() throws Exception {
        new PlatformAdmins(userRepository, " Catalog-User@example.com , nobody@example.com").run(null);
        assertThat(userRepository.findById(user.getId()).orElseThrow().getPlatformRole()).isEqualTo(PlatformRole.ADMIN);

        User twin = newUser("twin");
        twin.setEmail("shared@example.com");
        userRepository.save(twin);
        User twin2 = newUser("twin2");
        twin2.setEmail("SHARED@example.com");
        userRepository.save(twin2);
        new PlatformAdmins(userRepository, "shared@example.com").run(null);
        assertThat(userRepository.findById(twin.getId()).orElseThrow().getPlatformRole()).isEqualTo(PlatformRole.USER);
    }

    private TransactionResponse expense(String merchant) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(TransactionType.EXPENSE);
        request.setAmount(new BigDecimal("12.50"));
        request.setTransactionDate(Instant.now());
        request.setAccountId(checking.getId());
        request.setMerchant(merchant);
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private TransactionResponse rename(TransactionResponse tx, String name, User by, String logoUrl) {
        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setMerchant(name);
        request.setLogoUrl(logoUrl);
        return transactionService.updateTransactionDetails(environment.getId(), tx.getId(), by, request);
    }

    private Bank bank() {
        return bankRepository.save(Bank.builder()
                .externalId("test-bank").fullName("Test Bank").country("PL").build());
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
