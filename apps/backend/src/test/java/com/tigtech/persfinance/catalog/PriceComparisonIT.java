package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.LinePriceResponse;
import com.tigtech.persfinance.catalog.api.ProductItemRequest;
import com.tigtech.persfinance.catalog.api.ProductPriceResponse;
import com.tigtech.persfinance.catalog.api.ProductRequest;
import com.tigtech.persfinance.catalog.api.ReceiptTextRequest;
import com.tigtech.persfinance.catalog.application.CatalogProductService;
import com.tigtech.persfinance.catalog.application.PlatformSettingsService;
import com.tigtech.persfinance.catalog.application.PriceComparisonService;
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
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.api.ReplaceTransactionItemsRequest;
import com.tigtech.persfinance.ledger.application.TransactionService;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptItem;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptRequest;
import com.tigtech.persfinance.receipts.application.ReceiptConfirmService;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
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
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Users see where the products they buy are cheapest, without seeing anyone else's purchases. */
@SpringBootTest
@ActiveProfiles("test")
class PriceComparisonIT {

    @Autowired private ReceiptConfirmService receiptConfirmService;
    @Autowired private CatalogProductService productService;
    @Autowired private PriceComparisonService priceService;
    @Autowired private PlatformSettingsService settingsService;
    @Autowired private TransactionService transactionService;
    @Autowired private StoreRepository storeRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private DataSource dataSource;

    private User admin;
    private Shopper me;
    private UUID milk;
    private int users;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        users = 0;
        admin = userRepository.save(User.builder().displayName("Admin").email("admin@example.com")
                .authId("admin").status(UserStatus.ACTIVE).platformRole(PlatformRole.ADMIN).build());
        ProductRequest product = new ProductRequest();
        product.setFullName("Milk");
        product.setBaseUnit("L");
        UUID productId = productService.create(product, admin).getId();
        ProductItemRequest item = new ProductItemRequest();
        item.setBrand("Mlekovita");
        item.setPackageSize("1 L");
        milk = productService.addItem(productId, item, admin).getItems().get(0).getId();
        for (String name : List.of("Biedronka", "Lidl", "Kaufland", "Auchan")) {
            Store store = storeRepository.save(Store.builder().externalId(name.toLowerCase()).fullName(name).verified(true).build());
            ReceiptTextRequest text = new ReceiptTextRequest();
            text.setStoreId(store.getId());
            text.setText("MLEKOVITA MLEKO 1L");
            productService.addReceiptText(milk, text, admin);
        }
        me = shopper();
    }

    @Test
    void a_user_sees_what_they_paid_and_the_cheapest_store_they_know() {
        buy(me, "Lidl", "3.99", 10);
        buy(me, "Biedronka", "9.98", 2, "2");

        ProductPriceResponse row = priceService.products(me.environment.getId(), me.user).get(0);

        assertThat(row.getProductName()).isEqualTo("Milk");
        assertThat(row.getPurchases()).isEqualTo(2);
        assertThat(row.getLastStoreName()).isEqualTo("Biedronka");
        assertThat(row.getLastUnitPrice()).isEqualByComparingTo("4.99");
        assertThat(row.getCheapestStoreName()).isEqualTo("Lidl");
        assertThat(row.getSaving()).isEqualByComparingTo("1.00");
        assertThat(row.getStores()).extracting(ProductPriceResponse.StorePrice::getStoreName).containsExactly("Lidl", "Biedronka");
    }

    @Test
    void other_users_count_only_as_a_typical_price_and_only_when_enough_bought_there() {
        buy(me, "Biedronka", "4.99", 1);
        for (String price : List.of("3.49", "3.59", "3.29")) {
            buy(shopper(), "Kaufland", price, 3);
        }
        buy(shopper(), "Auchan", "1.99", 3);
        buy(shopper(), "Auchan", "1.99", 3);

        ProductPriceResponse row = priceService.products(me.environment.getId(), me.user).get(0);

        assertThat(row.getCheapestStoreName()).isEqualTo("Kaufland");
        assertThat(row.getCheapestUnitPrice()).isEqualByComparingTo("3.49");
        assertThat(row.getSaving()).isEqualByComparingTo("1.50");
        assertThat(row.getStores()).extracting(ProductPriceResponse.StorePrice::getStoreName)
                .containsExactly("Kaufland", "Biedronka");
        ProductPriceResponse.StorePrice kaufland = row.getStores().get(0);
        assertThat(kaufland.getYourUnitPrice()).isNull();
        assertThat(kaufland.getOthersUnitPrice()).isEqualByComparingTo("3.49");
    }

    @Test
    void an_admin_can_lower_the_threshold_but_never_below_two() {
        buy(me, "Biedronka", "4.99", 1);
        buy(shopper(), "Auchan", "1.99", 3);
        buy(shopper(), "Auchan", "2.19", 3);
        String key = "price_comparison.min_other_workspaces";

        assertThat(priceService.products(me.environment.getId(), me.user).get(0).getCheapestStoreName()).isEqualTo("Biedronka");

        assertThat(settingsService.update(key, 2, admin).getValue()).isEqualTo(2);
        ProductPriceResponse row = priceService.products(me.environment.getId(), me.user).get(0);
        assertThat(row.getCheapestStoreName()).isEqualTo("Auchan");
        assertThat(row.getCheapestUnitPrice()).isEqualByComparingTo("2.09");

        ResponseStatusException tooLow = assertThrows(ResponseStatusException.class, () -> settingsService.update(key, 1, admin));
        assertThat(tooLow.getStatusCode().value()).isEqualTo(400);
        ResponseStatusException notAdmin = assertThrows(ResponseStatusException.class, () -> settingsService.update(key, 5, me.user));
        assertThat(notAdmin.getStatusCode().value()).isEqualTo(403);
        assertThat(settingsService.list(admin)).filteredOn(s -> s.getKey().equals(key)).singleElement()
                .satisfies(s -> assertThat(s.getValue()).isEqualTo(2));
    }

    @Test
    void others_older_than_the_window_do_not_count() {
        buy(me, "Biedronka", "4.99", 1);
        for (String price : List.of("3.49", "3.59", "3.29")) {
            buy(shopper(), "Kaufland", price, 20);
        }
        assertThat(priceService.products(me.environment.getId(), me.user).get(0).getCheapestStoreName()).isEqualTo("Kaufland");

        settingsService.update("price_comparison.others_window_days", 14, admin);

        assertThat(priceService.products(me.environment.getId(), me.user).get(0).getCheapestStoreName()).isEqualTo("Biedronka");
    }

    @Test
    void editing_items_by_hand_keeps_the_product_links_true() {
        buy(me, "Lidl", "3.99", 10);
        UUID payment = buy(me, "Biedronka", "4.99", 1);
        int unlinkedBefore = productService.unlinkedTexts(null, null, admin).size();

        edit(payment, item("Bread", null, "4.99"));
        ProductPriceResponse row = priceService.products(me.environment.getId(), me.user).get(0);
        assertThat(row.getPurchases()).isEqualTo(1);
        assertThat(row.getLastStoreName()).isEqualTo("Lidl");
        assertThat(priceService.lines(me.environment.getId(), payment, me.user)).isEmpty();
        assertThat(productService.unlinkedTexts(null, null, admin)).hasSize(unlinkedBefore);

        edit(payment, item("Mlekovita mleko 1L", "on offer", "3.00"), item("Bread", null, "1.99"));
        row = priceService.products(me.environment.getId(), me.user).get(0);
        assertThat(row.getPurchases()).isEqualTo(2);
        assertThat(row.getLastStoreName()).isEqualTo("Biedronka");
        assertThat(row.getLastUnitPrice()).isEqualByComparingTo("3.00");
        assertThat(row.getCheapestStoreName()).isEqualTo("Biedronka");
        assertThat(productService.unlinkedTexts(null, null, admin)).hasSize(unlinkedBefore);

        transactionService.clearTransactionItems(me.environment.getId(), payment);
        assertThat(priceService.products(me.environment.getId(), me.user).get(0).getPurchases()).isEqualTo(1);
    }

    private void edit(UUID payment, ReplaceTransactionItemsRequest.ItemRequest... items) {
        ReplaceTransactionItemsRequest request = new ReplaceTransactionItemsRequest();
        request.setItems(List.of(items));
        transactionService.replaceTransactionItems(me.environment.getId(), payment, request);
    }

    private ReplaceTransactionItemsRequest.ItemRequest item(String name, String note, String amount) {
        ReplaceTransactionItemsRequest.ItemRequest item = new ReplaceTransactionItemsRequest.ItemRequest();
        item.setName(name);
        item.setNote(note);
        item.setAmount(new BigDecimal(amount));
        item.setQuantity(BigDecimal.ONE);
        item.setCategoryId(me.groceries.getId());
        return item;
    }

    @Test
    void a_receipt_shows_which_of_its_lines_are_cheaper_elsewhere() {
        buy(me, "Lidl", "3.99", 10);
        UUID payment = buy(me, "Biedronka", "4.99", 1);

        List<LinePriceResponse> lines = priceService.lines(me.environment.getId(), payment, me.user);

        assertThat(lines).singleElement().satisfies(line -> {
            assertThat(line.getProductLabel()).isEqualTo("Milk · Mlekovita 1 L");
            assertThat(line.getPaidUnitPrice()).isEqualByComparingTo("4.99");
            assertThat(line.getCheapestStoreName()).isEqualTo("Lidl");
            assertThat(line.getSaving()).isEqualByComparingTo("1.00");
        });
    }

    @Test
    void only_members_see_a_workspace_prices() {
        buy(me, "Biedronka", "4.99", 1);
        Shopper stranger = shopper();

        ResponseStatusException denied = assertThrows(ResponseStatusException.class,
                () -> priceService.products(me.environment.getId(), stranger.user));
        assertThat(denied.getStatusCode().value()).isEqualTo(403);
    }

    private UUID buy(Shopper who, String store, String amount, int daysAgo) {
        return buy(who, store, amount, daysAgo, "1");
    }

    private UUID buy(Shopper who, String store, String amount, int daysAgo, String quantity) {
        return receiptConfirmService.confirm(who.environment.getId(), who.user, ConfirmReceiptRequest.builder()
                .accountId(who.account.getId())
                .transactionDate(Instant.now().minus(daysAgo, ChronoUnit.DAYS))
                .merchant(store)
                .totalAmount(new BigDecimal(amount))
                .currency(who.account.getCurrency())
                .items(List.of(ConfirmReceiptItem.builder().name("MLEKOVITA MLEKO 1L").amount(new BigDecimal(amount))
                        .quantity(new BigDecimal(quantity)).categoryId(who.groceries.getId()).lineType("item").build()))
                .build()).getTransactionId();
    }

    private Shopper shopper() {
        return shopper("PLN");
    }

    private Shopper shopper(String currency) {
        users++;
        User user = userRepository.save(User.builder().displayName("Shopper " + users).email("s" + users + "@example.com")
                .authId("s" + users).status(UserStatus.ACTIVE).build());
        Environment env = environmentRepository.save(Environment.builder().name("Home " + users).type(EnvironmentType.PERSONAL)
                .baseCurrency(currency).owner(user).build());
        environmentMemberRepository.save(EnvironmentMember.builder().environment(env).user(user).role(EnvironmentRole.ADMIN).build());
        Account account = accountRepository.save(Account.builder().name("Card").currency(currency)
                .balance(new BigDecimal("500.00")).accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY).environment(env).build());
        Category groceries = categoryRepository.save(Category.builder().name("Groceries").type(TransactionType.EXPENSE)
                .environment(env).active(true).build());
        return new Shopper(user, env, account, groceries);
    }

    private record Shopper(User user, Environment environment, Account account, Category groceries) {}
}
