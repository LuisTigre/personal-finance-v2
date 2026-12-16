package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.CatalogStoreService;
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

    @GetMapping("/stores")
    @Operation(summary = "Find stores", description = "By name, bank spelling or rule; most used first, at most 50")
    public List<StoreAdminResponse> search(@RequestParam(required = false) String q, @AuthenticationPrincipal Jwt jwt) {
        return catalogStoreService.search(q, userService.getOrCreateUser(jwt));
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
