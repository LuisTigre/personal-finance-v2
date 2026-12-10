package com.tigtech.persfinance.smartshop.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.smartshop.domain.InvoiceItem;
import com.tigtech.persfinance.smartshop.infrastructure.CanonicalProductRepository;
import com.tigtech.persfinance.smartshop.infrastructure.CatalogItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceItemRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import com.tigtech.persfinance.smartshop.domain.CanonicalProduct;
import com.tigtech.persfinance.smartshop.domain.CatalogItem;
import com.tigtech.persfinance.smartshop.domain.ProductAlias;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.domain.BaseUnit;
import com.tigtech.persfinance.smartshop.infrastructure.ProductAliasRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringBootTest
@ActiveProfiles("test")
class ProductAliasLookupIT {

    @Autowired
    private InvoiceLineResolver invoiceLineResolver;

    @Autowired
    private CatalogItemRepository catalogItemRepository;

    @Autowired
    private CanonicalProductRepository canonicalProductRepository;

    @Autowired
    private StoreRepository storeRepository;

    @Autowired
    private ProductAliasRepository productAliasRepository;

    @Autowired
    private InvoiceItemRepository invoiceItemRepository;

    @Autowired
    private EnvironmentRepository environmentRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoBean
    private ProductIdentifier productIdentifier;

    private UUID environmentId;

    @BeforeEach
    void setup() {
        String suffix = UUID.randomUUID().toString();
        User user = userRepository.save(User.builder()
                .displayName("Shopper")
                .email("alias-lookup-" + suffix + "@example.com")
                .authId("alias-lookup-" + suffix)
                .status(UserStatus.ACTIVE)
                .build());
        Environment environment = environmentRepository.save(Environment.builder()
                .name("Alias lookup")
                .type(EnvironmentType.PERSONAL)
                .owner(user)
                .baseCurrency("PLN")
                .build());
        environmentId = environment.getId();
        seedCanonicalCatalog();
    }

    private void seedCanonicalCatalog() {
        if (storeRepository.findByExternalId("biedronka").isPresent()) {
            return;
        }
        Store biedronka = storeRepository.save(store("biedronka", "Biedronka", "BIE", "7791011327"));
        Store lidl = storeRepository.save(store("lidl", "Lidl", "LIDL", "7811897358"));
        Store zabka = storeRepository.save(store("zabka", "Żabka", "ZAB", "5223071241"));

        CanonicalProduct milk = catalogProduct("milk", "Milk");
        CanonicalProduct water = catalogProduct("mineral-water", "Mineral water");
        CatalogItem mlekovita = catalogItemRepository.save(item(milk, "Mlekovita", "1 L"));
        CatalogItem pilos = catalogItemRepository.save(item(milk, "Pilos", "1 L"));
        CatalogItem cisowianka = catalogItemRepository.save(item(water, "Cisowianka", "1.5 L"));

        productAliasRepository.save(alias(biedronka, "MLEKOVITA MLEKO 3,2% 1L", mlekovita));
        productAliasRepository.save(alias(lidl, "PILOS MLEKO 3,2% 1L", pilos));
        productAliasRepository.save(alias(zabka, "CISOWIANKA 1,5L", cisowianka));
    }

    private Store store(String externalId, String fullName, String acronym, String taxId) {
        return Store.builder()
                .externalId(externalId)
                .fullName(fullName)
                .acronym(acronym)
                .country("PL")
                .taxId(taxId)
                .build();
    }

    private CanonicalProduct catalogProduct(String externalId, String fullName) {
        return canonicalProductRepository.save(CanonicalProduct.builder()
                .externalId(externalId)
                .fullName(fullName)
                .country("PL")
                .baseUnit(BaseUnit.L)
                .essential(true)
                .build());
    }

    private CatalogItem item(CanonicalProduct product, String brand, String packageSize) {
        return CatalogItem.builder()
                .canonicalProduct(product)
                .brand(brand)
                .packageSize(packageSize)
                .build();
    }

    private ProductAlias alias(Store store, String rawReceiptText, CatalogItem catalogItem) {
        return ProductAlias.builder()
                .store(store)
                .rawReceiptText(rawReceiptText)
                .catalogItem(catalogItem)
                .needsReview(false)
                .build();
    }

    @Test
    void seededAliasesResolveToTheCatalogItemWithoutCallingAi() {
        assertAlias("biedronka", "MLEKOVITA MLEKO 3,2% 1L", "Mlekovita", "1 L", new BigDecimal("4.49"));
        assertAlias("lidl", "PILOS MLEKO 3,2% 1L", "Pilos", "1 L", new BigDecimal("3.29"));
        assertAlias("zabka", "CISOWIANKA 1,5L", "Cisowianka", "1.5 L", new BigDecimal("2.19"));

        verify(productIdentifier, never()).identify(anyString(), anyString());
    }

    @Test
    void unknownReceiptTextFallsThroughToIdentificationAndNeedsReview() {
        when(productIdentifier.identify("lidl", "UNKNOWN SNACK 40G"))
                .thenReturn(new ProductIdentifier.Identification(null, new BigDecimal("0.20")));

        InvoiceLineResolution resolution = invoiceLineResolver.register(
                environmentId, "lidl", "UNKNOWN SNACK 40G", new BigDecimal("5.00"));

        assertThat(resolution.identifiedByAlias()).isFalse();
        assertThat(resolution.needsReview()).isTrue();
        assertThat(resolution.catalogItemId()).isNull();
        assertThat(resolution.confidence()).isEqualByComparingTo("0.20");
        verify(productIdentifier).identify("lidl", "UNKNOWN SNACK 40G");

        InvoiceItem line = invoiceItemRepository.findById(resolution.invoiceItemId()).orElseThrow();
        assertThat(line.getCatalogItem()).isNull();
        assertThat(line.getPaidPrice()).isEqualByComparingTo("5.00");
    }

    private void assertAlias(String storeExternalId, String rawReceiptText, String brand, String packageSize, BigDecimal paidPrice) {
        UUID catalogItemId = catalogItemRepository.findByBrandAndPackageSize(brand, packageSize).orElseThrow().getId();

        InvoiceLineResolution resolution = invoiceLineResolver.register(
                environmentId, storeExternalId, rawReceiptText, paidPrice);

        assertThat(resolution.identifiedByAlias()).isTrue();
        assertThat(resolution.needsReview()).isFalse();
        assertThat(resolution.catalogItemId()).isEqualTo(catalogItemId);
        assertThat(resolution.confidence()).isGreaterThanOrEqualTo(InvoiceLineResolver.HIGH_CONFIDENCE);

        InvoiceItem line = invoiceItemRepository.findById(resolution.invoiceItemId()).orElseThrow();
        assertThat(line.getCatalogItem().getId()).isEqualTo(catalogItemId);
        assertThat(line.getPaidPrice()).isEqualByComparingTo(paidPrice);
    }
}
