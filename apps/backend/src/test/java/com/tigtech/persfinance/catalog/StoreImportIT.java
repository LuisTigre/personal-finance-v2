package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.CreateStoreRequest;
import com.tigtech.persfinance.catalog.api.StoreImportResponse;
import com.tigtech.persfinance.catalog.api.StoreImportResponse.Status;
import com.tigtech.persfinance.catalog.application.CatalogStoreService;
import com.tigtech.persfinance.catalog.application.StoreImportService;
import com.tigtech.persfinance.identity.domain.PlatformRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.MerchantPatternRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Admins add a country's common stores in one go, each line checked like a store added by hand. */
@SpringBootTest
@ActiveProfiles("test")
class StoreImportIT {

    private static final String LIST = String.join("\n",
            "name;country;rules;badge;colour",
            "Kero;AO;KERO|HIPER KERO;KR;#E30613",
            "Shoprite;AO;SHOPRITE",
            "# comment lines are ignored",
            "",
            "\"Candando, Lda\";AO;CANDANDO",
            "kero;ao;;",
            "Nosso Super;AO;KERO",
            "Pingo Doce;Portugal;PINGO DOCE",
            "Continente;PT;CONTINENTE");

    @Autowired private StoreImportService importService;
    @Autowired private CatalogStoreService storeService;
    @Autowired private StoreRepository storeRepository;
    @Autowired private MerchantPatternRepository patternRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User admin;
    private User user;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        admin = userRepository.save(User.builder().displayName("Admin").email("a@example.com").authId("a")
                .status(UserStatus.ACTIVE).platformRole(PlatformRole.ADMIN).build());
        user = userRepository.save(User.builder().displayName("User").email("u@example.com").authId("u")
                .status(UserStatus.ACTIVE).build());
        CreateStoreRequest existing = new CreateStoreRequest();
        existing.setFullName("Continente");
        existing.setCountry("PT");
        storeService.create(existing, admin);
    }

    @Test
    void a_dry_run_reports_every_line_and_saves_nothing() {
        long stores = storeRepository.count();
        long rules = patternRepository.count();

        StoreImportResponse result = importService.importStores(LIST, true, admin);

        assertThat(result.isDryRun()).isTrue();
        assertThat(result.getRows()).extracting(StoreImportResponse.Row::getName, StoreImportResponse.Row::getStatus)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("Kero", Status.READY),
                        org.assertj.core.groups.Tuple.tuple("Shoprite", Status.READY),
                        org.assertj.core.groups.Tuple.tuple("Candando, Lda", Status.READY),
                        org.assertj.core.groups.Tuple.tuple("kero", Status.DUPLICATE),
                        org.assertj.core.groups.Tuple.tuple("Nosso Super", Status.DUPLICATE),
                        org.assertj.core.groups.Tuple.tuple("Pingo Doce", Status.INVALID),
                        org.assertj.core.groups.Tuple.tuple("Continente", Status.EXISTS));
        assertThat(result.getRows()).extracting(StoreImportResponse.Row::getLine).containsExactly(2, 3, 6, 7, 8, 9, 10);
        assertThat(result.getReady()).isEqualTo(3);
        assertThat(result.getSkipped()).isEqualTo(3);
        assertThat(result.getInvalid()).isEqualTo(1);
        assertThat(storeRepository.count()).isEqualTo(stores);
        assertThat(patternRepository.count()).isEqualTo(rules);
    }

    @Test
    void an_import_adds_verified_stores_with_their_rules_and_skips_the_rest() {
        StoreImportResponse result = importService.importStores(LIST, false, admin);

        assertThat(result.getReady()).isEqualTo(3);
        assertThat(result.getRows()).filteredOn(r -> r.getStatus() == Status.CREATED).allSatisfy(r -> assertThat(r.getStoreId()).isNotNull());
        Store kero = storeRepository.findById(result.getRows().get(0).getStoreId()).orElseThrow();
        assertThat(kero.isVerified()).isTrue();
        assertThat(kero.getCountry()).isEqualTo("AO");
        assertThat(kero.getAcronym()).isEqualTo("KR");
        assertThat(kero.getPrimaryColor()).isEqualToIgnoringCase("#E30613");
        assertThat(storeService.detail(kero.getId(), admin).getPatterns()).extracting(p -> p.getPattern())
                .containsExactlyInAnyOrder("KERO", "HIPER KERO");
        assertThat(storeService.search("", "AO", admin)).extracting(d -> d.getStore().getFullName())
                .containsExactlyInAnyOrder("Kero", "Shoprite", "Candando, Lda");

        // Running the same list again adds nothing.
        StoreImportResponse again = importService.importStores(LIST, false, admin);
        assertThat(again.getReady()).isZero();
        assertThat(again.getRows().get(0).getStatus()).isEqualTo(Status.EXISTS);
    }

    @Test
    void only_admins_import_and_an_empty_or_huge_list_is_refused() {
        assertThat(status(() -> importService.importStores(LIST, true, user))).isEqualTo(403);
        assertThat(status(() -> importService.importStores(" \n# nothing\n", true, admin))).isEqualTo(400);
        String huge = String.join("\n", java.util.stream.IntStream.range(0, 501).mapToObj(i -> "Store " + i).toList());
        assertThat(status(() -> importService.importStores(huge, true, admin))).isEqualTo(400);
    }

    private static int status(org.junit.jupiter.api.function.Executable call) {
        return assertThrows(ResponseStatusException.class, call).getStatusCode().value();
    }
}
