package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.CountryRequest;
import com.tigtech.persfinance.catalog.api.CountryResponse;
import com.tigtech.persfinance.catalog.api.ProductAdminResponse;
import com.tigtech.persfinance.catalog.api.ProductItemRequest;
import com.tigtech.persfinance.catalog.api.ProductRequest;
import com.tigtech.persfinance.catalog.api.ReceiptTextRequest;
import com.tigtech.persfinance.catalog.application.CatalogOverviewService;
import com.tigtech.persfinance.catalog.application.CatalogProductService;
import com.tigtech.persfinance.catalog.application.CountryService;
import com.tigtech.persfinance.identity.domain.PlatformRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.smartshop.domain.Store;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Admins keep the product catalogue and the list of countries the app serves. */
@SpringBootTest
@ActiveProfiles("test")
class AdminProductsCountriesIT {

    @Autowired private CatalogProductService productService;
    @Autowired private CountryService countryService;
    @Autowired private CatalogOverviewService overviewService;
    @Autowired private StoreRepository storeRepository;
    @Autowired private BankRepository bankRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private User admin;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = newUser("cat-user");
        admin = newUser("cat-admin");
        admin.setPlatformRole(PlatformRole.ADMIN);
        admin = userRepository.save(admin);
    }

    @Test
    void an_admin_builds_a_product_with_brands_and_receipt_texts() {
        Store biedronka = storeRepository.save(Store.builder().externalId("bie").fullName("Biedronka").country("PL").build());
        ProductAdminResponse milk = productService.create(product("Milk", "PL", "L", true), admin);
        milk = productService.addItem(milk.getId(), item("Mlekovita", "1 L", "5900512300108"), admin);
        UUID itemId = milk.getItems().get(0).getId();

        ProductAdminResponse withText = productService.addReceiptText(itemId, text(biedronka.getId(), "MLEKOVITA MLEKO 3,2% 1L"), admin);

        assertThat(milk.getBaseUnit()).isEqualTo("L");
        assertThat(milk.isEssential()).isTrue();
        assertThat(withText.getItems().get(0).getReceiptTexts()).extracting(ProductAdminResponse.ReceiptText::getStoreName)
                .containsExactly("Biedronka");
        assertThat(productService.list("mlekovita mleko", null, admin)).hasSize(1);
        assertThat(productService.list(null, "PT", admin)).isEmpty();

        UUID textId = withText.getItems().get(0).getReceiptTexts().get(0).getId();
        productService.deleteReceiptText(textId, admin);
        assertThat(productService.list(null, null, admin).get(0).getItems().get(0).getReceiptTexts()).isEmpty();
    }

    @Test
    void products_items_and_receipt_texts_are_not_added_twice() {
        Store lidl = storeRepository.save(Store.builder().externalId("lidl").fullName("Lidl").country("PL").build());
        ProductAdminResponse milk = productService.create(product("Milk", "PL", "L", false), admin);
        milk = productService.addItem(milk.getId(), item("Pilos", "1 L", "5900000000017"), admin);
        UUID itemId = milk.getItems().get(0).getId();
        UUID milkId = milk.getId();
        productService.addReceiptText(itemId, text(lidl.getId(), "PILOS MLEKO 1L"), admin);

        assertStatus(() -> productService.create(product("MILK", "PL", "L", false), admin), 409);
        assertStatus(() -> productService.addItem(milkId, item("pilos", "1 l", null), admin), 409);
        assertStatus(() -> productService.addItem(milkId, item("Other", "2 L", "5900000000017"), admin), 409);
        assertStatus(() -> productService.addReceiptText(itemId, text(lidl.getId(), "PILOS MLEKO 1L"), admin), 409);
        assertStatus(() -> productService.create(product("Bread", "PL", "BOX", false), admin), 400);
        assertStatus(() -> productService.create(product("Bread", "PL", null, false), admin), 400);
        assertStatus(() -> productService.addItem(milkId, item("Łaciate", "1 L", "12ab"), admin), 400);
        assertStatus(() -> productService.create(product("Bread", "PL", "UNIT", false), user), 403);
        assertThat(productService.create(product("Milk", "PT", "L", false), admin).getCountry()).isEqualTo("PT");
    }

    @Test
    void an_admin_edits_a_product_and_an_item() {
        ProductAdminResponse milk = productService.create(product("Milk", "PL", "L", false), admin);
        milk = productService.addItem(milk.getId(), item("Mlekovita", "1 L", null), admin);
        ProductRequest fix = new ProductRequest();
        fix.setFullName("Milk 3.2%");
        fix.setEssential(true);
        ProductItemRequest size = new ProductItemRequest();
        size.setPackageSize("2 L");

        ProductAdminResponse fixed = productService.update(milk.getId(), fix, admin);
        ProductAdminResponse resized = productService.updateItem(milk.getItems().get(0).getId(), size, admin);

        assertThat(fixed.getFullName()).isEqualTo("Milk 3.2%");
        assertThat(fixed.isEssential()).isTrue();
        assertThat(resized.getItems().get(0).getPackageSize()).isEqualTo("2 L");
        assertThat(resized.getItems().get(0).getBrand()).isEqualTo("Mlekovita");
    }

    @Test
    void a_country_gets_its_name_and_currency_from_the_code_and_codes_in_use_are_offered() {
        storeRepository.save(Store.builder().externalId("kero").fullName("Kero").country("AO").build());
        bankRepository.save(Bank.builder().externalId("pko").fullName("PKO").country("PL").build());

        CountryResponse angola = countryService.save(country("ao", null, null), admin);
        CountryRequest rename = country(null, "Republic of Angola", null);

        assertThat(angola.getName()).isEqualTo("Angola");
        assertThat(angola.getCurrency()).isEqualTo("AOA");
        assertThat(angola.isSaved()).isTrue();
        assertThat(angola.getStores()).isEqualTo(1);
        assertThat(countryService.list(admin)).extracting(CountryResponse::getCode, CountryResponse::isSaved)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("AO", true), org.assertj.core.groups.Tuple.tuple("PL", false));
        assertThat(countryService.update("AO", rename, admin).getName()).isEqualTo("Republic of Angola");
        assertThat(overviewService.overview(admin).getCountries()).extracting(r -> r.getName())
                .contains("Republic of Angola", "Poland");
    }

    @Test
    void a_country_needs_a_real_code_a_real_currency_and_is_added_once() {
        countryService.save(country("PT", null, null), admin);

        assertStatus(() -> countryService.save(country("PT", null, null), admin), 409);
        assertStatus(() -> countryService.save(country("XX", null, null), admin), 400);
        assertStatus(() -> countryService.save(country("Angola", null, null), admin), 400);
        assertStatus(() -> countryService.save(country("AO", null, "KWZ1"), admin), 400);
        assertStatus(() -> countryService.save(country("AO", null, null), user), 403);
        assertThat(countryService.save(country("AO", "Angola", "usd"), admin).getCurrency()).isEqualTo("USD");
    }

    private static ProductRequest product(String name, String country, String unit, boolean essential) {
        ProductRequest request = new ProductRequest();
        request.setFullName(name);
        request.setCountry(country);
        request.setBaseUnit(unit);
        request.setEssential(essential);
        return request;
    }

    private static ProductItemRequest item(String brand, String size, String barcode) {
        ProductItemRequest request = new ProductItemRequest();
        request.setBrand(brand);
        request.setPackageSize(size);
        request.setBarcode(barcode);
        return request;
    }

    private static ReceiptTextRequest text(UUID storeId, String text) {
        ReceiptTextRequest request = new ReceiptTextRequest();
        request.setStoreId(storeId);
        request.setText(text);
        return request;
    }

    private static CountryRequest country(String code, String name, String currency) {
        CountryRequest request = new CountryRequest();
        request.setCode(code);
        request.setName(name);
        request.setCurrency(currency);
        return request;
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
