package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.CatalogStoreService;
import com.tigtech.persfinance.catalog.application.PaymentStoreBackfill;
import com.tigtech.persfinance.catalog.application.StoreImportService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Catalogue admin", description = "Platform admins look after the shared store and bank catalogue")
@SecurityRequirement(name = "bearerAuth")
public class CatalogStoreController {

    private final CatalogStoreService catalogStoreService;
    private final UserService userService;
    private final PaymentStoreBackfill paymentStoreBackfill;
    private final StoreImportService storeImportService;

    @GetMapping("/stores")
    @Operation(summary = "Find stores", description = "By name, bank spelling or rule, optionally in one country "
            + "(\"-\" for no country); most used first, at most 50")
    public List<StoreAdminResponse> search(@RequestParam(required = false) String q,
                                           @RequestParam(required = false) String country,
                                           @AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.search(q, country, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/stores")
    @Operation(summary = "Add a store", description = "Starts verified, with optional rules, so payments arrive linked to it")
    public ResponseEntity<StoreAdminResponse> create(@RequestBody CreateStoreRequest request, @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
                .body(catalogStoreService.create(request, userService.getOrCreateUser(jwt)));
    }

    @PostMapping("/stores/import")
    @Operation(summary = "Add many stores", description = "One per line: name, country, rules (separated by |), badge, colour, logo. "
            + "Each starts verified, like a store added by hand; dryRun checks every line and saves nothing")
    public StoreImportResponse importStores(@RequestBody StoreImportRequest request, @AuthenticationPrincipal Jwt jwt) {
        return storeImportService.importStores(request == null ? null : request.getText(),
                request != null && request.isDryRun(), userService.getOrCreateUser(jwt));
    }

    @PostMapping("/stores/link-old-payments")
    @Operation(summary = "Link old payments to stores", description = "Payments with no store yet whose bank text matches a rule "
            + "or a verified store are linked to it, as new payments are; counts only")
    public PaymentStoreBackfillResponse linkOldPayments(@AuthenticationPrincipal Jwt jwt) {
        return paymentStoreBackfill.run(userService.getOrCreateUser(jwt));
    }

    @GetMapping("/store-countries")
    @Operation(summary = "Countries with stores", description = "Each country and how many stores it has")
    public List<StoreCountryResponse> countries(@AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.countries(userService.getOrCreateUser(jwt));
    }

    @GetMapping("/stores/{storeId}")
    @Operation(summary = "One store", description = "With its bank spellings and rules")
    public StoreAdminResponse detail(@PathVariable UUID storeId, @AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.detail(storeId, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/stores/{storeId}/patterns")
    @Operation(summary = "Add a rule", description = "Merchant text that starts with or contains these words goes to this store")
    public MerchantPatternResponse addPattern(@PathVariable UUID storeId,
                                              @RequestBody CreateMerchantPatternRequest request,
                                              @AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.addPattern(storeId, request, userService.getOrCreateUser(jwt));
    }

    @DeleteMapping("/merchant-patterns/{patternId}")
    @Operation(summary = "Remove a rule")
    public ResponseEntity<Void> deletePattern(@PathVariable UUID patternId, @AuthenticationPrincipal Jwt jwt) {
        catalogStoreService.deletePattern(patternId, userService.getOrCreateUser(jwt));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/merchant-patterns/test")
    @Operation(summary = "Test a merchant text", description = "Shows which store it would land on; changes nothing")
    public MerchantPreviewResponse test(@RequestParam String text,
                                        @RequestParam(required = false) String country,
                                        @AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.preview(text, country, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/stores/{storeId}/merge")
    @Operation(summary = "Merge a duplicate store", description = "Moves everything to the other store and removes this one")
    public StoreAdminResponse merge(@PathVariable UUID storeId,
                                    @RequestBody MergeStoreRequest request,
                                    @AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.merge(storeId, request, userService.getOrCreateUser(jwt));
    }
}
