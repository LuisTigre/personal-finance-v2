package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.CatalogTaskResponse;
import com.tigtech.persfinance.catalog.api.CatalogTasksResponse;
import com.tigtech.persfinance.catalog.api.CreateCatalogReportRequest;
import com.tigtech.persfinance.catalog.api.UpdateStoreRequest;
import com.tigtech.persfinance.catalog.application.CatalogAdminService;
import com.tigtech.persfinance.catalog.application.CatalogReportService;
import com.tigtech.persfinance.catalog.application.CatalogTaskService;
import com.tigtech.persfinance.catalog.domain.CatalogReportReason;
import com.tigtech.persfinance.catalog.domain.CatalogReportStatus;
import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import com.tigtech.persfinance.catalog.infrastructure.CatalogReportRepository;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.PlatformRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.smartshop.domain.Invoice;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Users report wrong catalogue entries; admins get one to-do list with reports first,
 * then missing logos (most used first), then unverified logos (most recently changed first).
 */
@SpringBootTest
@ActiveProfiles("test")
class CatalogReportsIT {

    @Autowired private CatalogReportService reportService;
    @Autowired private CatalogTaskService taskService;
    @Autowired private CatalogAdminService adminService;
    @Autowired private CatalogReportRepository reportRepository;
    @Autowired private StoreRepository storeRepository;
    @Autowired private BankRepository bankRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private User other;
    private User admin;
    private Environment environment;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = newUser("reporter");
        other = newUser("other");
        admin = newUser("admin");
        admin.setPlatformRole(PlatformRole.ADMIN);
        admin = userRepository.save(admin);
        environment = environmentRepository.save(Environment.builder()
                .name("Home").type(EnvironmentType.PERSONAL).baseCurrency("PLN").owner(user).build());
    }

    @Test
    void a_report_puts_the_store_first_in_the_admin_list() {
        Store zabka = store("Zabka", "https://cdn.test/z.png", true, null);
        store("Lidl", null, false, null);

        reportService.report(user, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_LOGO, "ZABKA Z7180 K.1"));
        CatalogTasksResponse tasks = taskService.tasks(admin);

        CatalogTaskResponse first = tasks.getTasks().get(0);
        assertThat(first.getType()).isEqualTo(CatalogTaskService.REPORTED);
        assertThat(first.getName()).isEqualTo("Zabka");
        assertThat(first.getReports()).hasSize(1);
        assertThat(first.getReports().get(0).getMerchantRaw()).isEqualTo("ZABKA Z7180 K.1");
        assertThat(tasks.getCounts().get(CatalogTaskService.REPORTED)).isEqualTo(1);
    }

    @Test
    void reporting_the_same_entry_again_updates_the_open_report() {
        Store zabka = store("Zabka", "https://cdn.test/z.png", true, null);

        reportService.report(user, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_LOGO, null));
        reportService.report(user, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_NAME, null));
        reportService.report(other, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_LOGO, null));

        assertThat(reportRepository.findAll()).hasSize(2);
        assertThat(taskService.tasks(admin).getTasks().get(0).getReports()).hasSize(2);
    }

    @Test
    void closing_a_report_closes_every_open_report_on_that_entry() {
        Store zabka = store("Zabka", "https://cdn.test/z.png", true, null);
        UUID id = reportService.report(user, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_LOGO, null)).getId();
        reportService.report(other, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_LOGO, null));

        reportService.close(id, CatalogReportStatus.RESOLVED, admin);

        assertThat(reportRepository.findAll()).allMatch(r -> r.getStatus() == CatalogReportStatus.RESOLVED);
        assertThat(taskService.tasks(admin).getCounts().get(CatalogTaskService.REPORTED)).isZero();
    }

    @Test
    void missing_logos_list_banks_and_the_most_used_stores_first() {
        bankRepository.save(Bank.builder().externalId("pko").fullName("PKO").country("PL").build());
        Store rare = store("Rare Shop", null, false, null);
        Store busy = store("Busy Shop", null, false, null);
        invoice(busy);
        invoice(busy);
        invoice(rare);

        List<CatalogTaskResponse> missing = taskService.tasks(admin).getTasks().stream()
                .filter(t -> t.getType().equals(CatalogTaskService.MISSING_LOGO)).toList();

        assertThat(missing).extracting(CatalogTaskResponse::getName).containsExactly("PKO", "Busy Shop", "Rare Shop");
        assertThat(missing.get(1).getUsage()).isEqualTo(2L);
    }

    @Test
    void unverified_logos_to_review_show_the_latest_change_first_and_skip_verified_ones() {
        store("Old", "https://cdn.test/o.png", false, Instant.parse("2026-01-01T00:00:00Z"));
        store("New", "https://cdn.test/n.png", false, Instant.parse("2026-12-01T00:00:00Z"));
        store("Checked", "https://cdn.test/c.png", true, Instant.now());

        List<CatalogTaskResponse> review = taskService.tasks(admin).getTasks().stream()
                .filter(t -> t.getType().equals(CatalogTaskService.REVIEW_LOGO)).toList();

        assertThat(review).extracting(CatalogTaskResponse::getName).containsExactly("New", "Old");
    }

    @Test
    void only_admins_see_the_list_close_reports_or_edit_stores() {
        Store zabka = store("Zabka", null, false, null);
        UUID id = reportService.report(user, report(CatalogTargetType.STORE, zabka.getId(), CatalogReportReason.WRONG_NAME, null)).getId();
        UpdateStoreRequest edit = new UpdateStoreRequest();
        edit.setLogoUrl("https://cdn.test/fake.png");

        assertStatus(() -> taskService.tasks(user), 403);
        assertStatus(() -> reportService.close(id, CatalogReportStatus.REJECTED, user), 403);
        assertStatus(() -> adminService.updateStore(zabka.getId(), edit, user), 403);
    }

    @Test
    void an_admin_fixes_a_store_for_everyone() {
        Store zabka = store("zabka", null, false, null);
        UpdateStoreRequest edit = new UpdateStoreRequest();
        edit.setFullName("Żabka");
        edit.setCountry("pl");
        edit.setLogoUrl("https://cdn.test/zabka.png");

        adminService.updateStore(zabka.getId(), edit, admin);

        Store saved = storeRepository.findById(zabka.getId()).orElseThrow();
        assertThat(saved.getFullName()).isEqualTo("Żabka");
        assertThat(saved.getCountry()).isEqualTo("PL");
        assertThat(saved.getLogoUrl()).isEqualTo("https://cdn.test/zabka.png");
        assertThat(saved.getUpdatedAt()).isNotNull();

        UpdateStoreRequest bad = new UpdateStoreRequest();
        bad.setCountry("Poland");
        assertStatus(() -> adminService.updateStore(zabka.getId(), bad, admin), 400);
    }

    @Test
    void a_report_needs_an_existing_entry_and_a_reason() {
        assertStatus(() -> reportService.report(user, report(CatalogTargetType.BANK, UUID.randomUUID(), CatalogReportReason.WRONG_LOGO, null)), 404);
        assertStatus(() -> reportService.report(user, report(CatalogTargetType.BANK, UUID.randomUUID(), null, null)), 400);
    }

    private CreateCatalogReportRequest report(CatalogTargetType type, UUID id, CatalogReportReason reason, String raw) {
        CreateCatalogReportRequest request = new CreateCatalogReportRequest();
        request.setTargetType(type);
        request.setTargetId(id);
        request.setReason(reason);
        request.setMerchantRaw(raw);
        return request;
    }

    private Store store(String name, String logo, boolean verified, Instant updatedAt) {
        return storeRepository.save(Store.builder()
                .externalId(name.toLowerCase().replace(' ', '-')).fullName(name).logoUrl(logo)
                .verified(verified).updatedAt(updatedAt).build());
    }

    private void invoice(Store store) {
        invoiceRepository.save(Invoice.builder().environmentId(environment.getId()).store(store).build());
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
