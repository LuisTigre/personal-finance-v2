package com.tigtech.persfinance.catalog;

import com.tigtech.persfinance.catalog.api.ProductAdminResponse;
import com.tigtech.persfinance.catalog.api.ProductItemRequest;
import com.tigtech.persfinance.catalog.api.ProductRequest;
import com.tigtech.persfinance.catalog.api.ReceiptTextLinkResponse;
import com.tigtech.persfinance.catalog.api.ReceiptTextRequest;
import com.tigtech.persfinance.catalog.api.UnlinkedReceiptTextResponse;
import com.tigtech.persfinance.catalog.application.CatalogOverviewService;
import com.tigtech.persfinance.catalog.application.CatalogProductService;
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
import com.tigtech.persfinance.receipts.api.ConfirmReceiptItem;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptRequest;
import com.tigtech.persfinance.receipts.application.ReceiptConfirmService;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Receipt lines point at the shared product catalogue through each store's receipt texts. */
@SpringBootTest
@ActiveProfiles("test")
class ReceiptProductsIT {

    @Autowired private ReceiptConfirmService receiptConfirmService;
    @Autowired private CatalogProductService productService;
    @Autowired private CatalogOverviewService overviewService;
    @Autowired private InvoiceItemRepository invoiceItemRepository;
    @Autowired private StoreRepository storeRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private User admin;
    private Environment environment;
    private Account account;
    private Category groceries;
    private Store biedronka;
    private UUID milkItem;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = userRepository.save(User.builder().displayName("Shopper").email("shopper@example.com")
                .authId("shopper").status(UserStatus.ACTIVE).build());
        admin = userRepository.save(User.builder().displayName("Admin").email("admin@example.com")
                .authId("admin").status(UserStatus.ACTIVE).platformRole(PlatformRole.ADMIN).build());
        environment = environmentRepository.save(Environment.builder().name("Home").type(EnvironmentType.PERSONAL)
                .baseCurrency("PLN").owner(user).build());
        environmentMemberRepository.save(EnvironmentMember.builder().environment(environment).user(user)
                .role(EnvironmentRole.ADMIN).build());
        account = accountRepository.save(Account.builder().name("Revolut").currency("PLN")
                .balance(new BigDecimal("500.00")).accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY).environment(environment).build());
        groceries = categoryRepository.save(Category.builder().name("Groceries").type(TransactionType.EXPENSE)
                .environment(environment).active(true).build());
        biedronka = storeRepository.save(Store.builder().externalId("biedronka").fullName("Biedronka")
                .verified(true).build());

        ProductAdminResponse milk = productService.create(product("Milk", "L"), admin);
        milk = productService.addItem(milk.getId(), item("Mlekovita", "1 L"), admin);
        milkItem = milk.getItems().get(0).getId();
        productService.addReceiptText(milkItem, text(biedronka.getId(), "MLEKOVITA MLEKO 1L"), admin);
    }

    @Test
    void a_receipt_line_with_a_linked_text_is_a_purchase_and_new_texts_wait_for_an_admin() {
        confirm("2026-12-01T10:00:00Z",
                line(" mlekovita  mleko 1l ", "4.99", "1"),
                line("BULKA KAJZERKA", "2.07", "3"),
                discount("RABAT", "1.00"));

        assertThat(purchases(milkItem)).isEqualTo(1);
        List<UnlinkedReceiptTextResponse> waiting = productService.unlinkedTexts(null, null, admin);
        assertThat(waiting).extracting(UnlinkedReceiptTextResponse::getText, UnlinkedReceiptTextResponse::getSeen,
                UnlinkedReceiptTextResponse::getStoreName)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("BULKA KAJZERKA", 1, "Biedronka"));
        assertThat(overviewService.overview(admin).getReceiptTextsToLink()).isEqualTo(1);
        assertThat(invoiceItemRepository.findAll()).singleElement()
                .satisfies(row -> assertThat(row.getQuantity()).isEqualByComparingTo("1"));
    }

    @Test
    void linking_a_waiting_text_links_the_purchases_already_made_and_the_next_ones() {
        confirm("2026-12-01T10:00:00Z", line("BULKA KAJZERKA", "2.07", "3"));
        confirm("2026-12-02T10:00:00Z", line("Bulka Kajzerka", "1.38", "2"));
        UnlinkedReceiptTextResponse roll = productService.unlinkedTexts("kajzerka", null, admin).get(0);
        assertThat(roll.getSeen()).isEqualTo(2);

        ProductAdminResponse bread = productService.create(product("Bread roll", "UNIT"), admin);
        UUID rollItem = productService.addItem(bread.getId(), item("Kajzerka", "75 g"), admin).getItems().get(0).getId();
        ReceiptTextLinkResponse linked = productService.linkReceiptText(roll.getId(), rollItem, admin);

        assertThat(linked.getPurchasesLinked()).isEqualTo(2);
        assertThat(linked.getProduct().getItems().get(0).getPurchases()).isEqualTo(2);
        assertThat(productService.unlinkedTexts(null, null, admin)).isEmpty();

        confirm("2026-12-03T10:00:00Z", line("BULKA KAJZERKA", "0.69", "1"));
        assertThat(purchases(rollItem)).isEqualTo(3);
    }

    @Test
    void saving_the_same_receipt_again_replaces_its_links_instead_of_adding_more() {
        confirm("2026-12-01T10:00:00Z", line("MLEKOVITA MLEKO 1L", "4.99", "1"));
        confirm("2026-12-01T10:00:00Z", line("MLEKOVITA MLEKO 1L", "4.99", "1"));

        assertThat(purchases(milkItem)).isEqualTo(1);
    }

    @Test
    void a_text_set_aside_leaves_the_list_and_removing_a_text_takes_back_its_purchases() {
        confirm("2026-12-01T10:00:00Z", line("MLEKOVITA MLEKO 1L", "4.99", "1"), line("TORBA", "0.50", "1"));
        UUID bag = productService.unlinkedTexts(null, null, admin).get(0).getId();

        productService.setAsideReceiptText(bag, admin);
        confirm("2026-12-02T10:00:00Z", line("TORBA", "0.50", "1"));
        assertThat(productService.unlinkedTexts(null, null, admin)).isEmpty();

        UUID milkText = productService.list("milk", null, admin).get(0).getItems().get(0).getReceiptTexts().get(0).getId();
        productService.deleteReceiptText(milkText, admin);
        assertThat(purchases(milkItem)).isZero();
    }

    private long purchases(UUID itemId) {
        return productService.list(null, null, admin).stream()
                .flatMap(p -> p.getItems().stream())
                .filter(i -> i.getId().equals(itemId))
                .findFirst().orElseThrow().getPurchases();
    }

    private void confirm(String when, ConfirmReceiptItem... lines) {
        BigDecimal total = BigDecimal.ZERO;
        for (ConfirmReceiptItem line : lines) {
            total = "discount".equals(line.getLineType()) ? total.subtract(line.getAmount().abs()) : total.add(line.getAmount());
        }
        receiptConfirmService.confirm(environment.getId(), user, ConfirmReceiptRequest.builder()
                .accountId(account.getId())
                .transactionDate(Instant.parse(when))
                .merchant("Biedronka")
                .totalAmount(total)
                .currency("PLN")
                .items(List.of(lines))
                .build());
    }

    private ConfirmReceiptItem line(String name, String amount, String quantity) {
        return ConfirmReceiptItem.builder().name(name).amount(new BigDecimal(amount)).quantity(new BigDecimal(quantity))
                .categoryId(groceries.getId()).lineType("item").build();
    }

    private ConfirmReceiptItem discount(String name, String amount) {
        return ConfirmReceiptItem.builder().name(name).amount(new BigDecimal(amount).negate())
                .categoryId(groceries.getId()).lineType("discount").build();
    }

    private static ProductRequest product(String name, String unit) {
        ProductRequest request = new ProductRequest();
        request.setFullName(name);
        request.setBaseUnit(unit);
        return request;
    }

    private static ProductItemRequest item(String brand, String size) {
        ProductItemRequest request = new ProductItemRequest();
        request.setBrand(brand);
        request.setPackageSize(size);
        return request;
    }

    private static ReceiptTextRequest text(UUID storeId, String text) {
        ReceiptTextRequest request = new ReceiptTextRequest();
        request.setStoreId(storeId);
        request.setText(text);
        return request;
    }
}
