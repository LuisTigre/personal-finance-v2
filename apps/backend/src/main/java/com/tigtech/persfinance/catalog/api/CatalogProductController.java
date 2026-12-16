package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.CatalogProductService;
import com.tigtech.persfinance.catalog.application.CountryService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Catalogue admin", description = "Platform admins look after the shared catalogue")
@SecurityRequirement(name = "bearerAuth")
public class CatalogProductController {

    private final CatalogProductService productService;
    private final CountryService countryService;
    private final UserService userService;

    @GetMapping("/products")
    @Operation(summary = "Products", description = "Canonical products with their items and receipt texts; optional search or country")
    public List<ProductAdminResponse> products(@RequestParam(required = false) String q,
                                               @RequestParam(required = false) String country,
                                               @AuthenticationPrincipal Jwt jwt) {
        return productService.list(q, country, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/products")
    @Operation(summary = "Add a product", description = "e.g. Milk, measured in L")
    public ResponseEntity<ProductAdminResponse> createProduct(@RequestBody ProductRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(request, userService.getOrCreateUser(jwt)));
    }

    @PatchMapping("/products/{productId}")
    @Operation(summary = "Edit a product")
    public ProductAdminResponse updateProduct(@PathVariable UUID productId, @RequestBody ProductRequest request,
                                              @AuthenticationPrincipal Jwt jwt) {
        return productService.update(productId, request, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/products/{productId}/items")
    @Operation(summary = "Add a brand and size", description = "e.g. Mlekovita 1 L")
    public ProductAdminResponse addItem(@PathVariable UUID productId, @RequestBody ProductItemRequest request,
                                        @AuthenticationPrincipal Jwt jwt) {
        return productService.addItem(productId, request, userService.getOrCreateUser(jwt));
    }

    @PatchMapping("/product-items/{itemId}")
    @Operation(summary = "Edit a brand and size")
    public ProductAdminResponse updateItem(@PathVariable UUID itemId, @RequestBody ProductItemRequest request,
                                           @AuthenticationPrincipal Jwt jwt) {
        return productService.updateItem(itemId, request, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/product-items/{itemId}/receipt-texts")
    @Operation(summary = "Add a receipt text", description = "How one store prints this item on its receipts")
    public ProductAdminResponse addReceiptText(@PathVariable UUID itemId, @RequestBody ReceiptTextRequest request,
                                               @AuthenticationPrincipal Jwt jwt) {
        return productService.addReceiptText(itemId, request, userService.getOrCreateUser(jwt));
    }

    @DeleteMapping("/receipt-texts/{textId}")
    @Operation(summary = "Remove a receipt text")
    public ResponseEntity<Void> deleteReceiptText(@PathVariable UUID textId, @AuthenticationPrincipal Jwt jwt) {
        productService.deleteReceiptText(textId, userService.getOrCreateUser(jwt));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/receipt-texts/unlinked")
    @Operation(summary = "Receipt texts to link", description = "Texts seen on receipts that point at no product yet, most seen first")
    public List<UnlinkedReceiptTextResponse> unlinkedReceiptTexts(@RequestParam(required = false) String q,
                                                                  @RequestParam(required = false) String country,
                                                                  @AuthenticationPrincipal Jwt jwt) {
        return productService.unlinkedTexts(q, country, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/receipt-texts/{textId}/link")
    @Operation(summary = "Link a receipt text", description = "Points it at a product item and links the purchases already made with it")
    public ReceiptTextLinkResponse linkReceiptText(@PathVariable UUID textId, @RequestBody LinkReceiptTextRequest request,
                                                   @AuthenticationPrincipal Jwt jwt) {
        return productService.linkReceiptText(textId, request == null ? null : request.getItemId(), userService.getOrCreateUser(jwt));
    }

    @PostMapping("/receipt-texts/{textId}/set-aside")
    @Operation(summary = "Not a product", description = "Takes a receipt text (a bag, a deposit) off the list to link")
    public ResponseEntity<Void> setAsideReceiptText(@PathVariable UUID textId, @AuthenticationPrincipal Jwt jwt) {
        productService.setAsideReceiptText(textId, userService.getOrCreateUser(jwt));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/countries")
    @Operation(summary = "Countries", description = "Added countries, then codes only seen on stores or banks")
    public List<CountryResponse> countries(@AuthenticationPrincipal Jwt jwt) {
        return countryService.list(userService.getOrCreateUser(jwt));
    }

    @PostMapping("/countries")
    @Operation(summary = "Add a country", description = "Name and currency are filled in from the code when empty")
    public ResponseEntity<CountryResponse> addCountry(@RequestBody CountryRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED).body(countryService.save(request, userService.getOrCreateUser(jwt)));
    }

    @PatchMapping("/countries/{code}")
    @Operation(summary = "Edit a country", description = "Name or currency")
    public CountryResponse updateCountry(@PathVariable String code, @RequestBody CountryRequest request,
                                         @AuthenticationPrincipal Jwt jwt) {
        return countryService.update(code, request, userService.getOrCreateUser(jwt));
    }
}
