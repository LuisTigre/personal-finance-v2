package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.PriceComparisonService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Where the products a workspace buys are cheapest, from receipts linked to the product catalogue. */
@RestController
@RequestMapping("/api/v1/environments/{environmentId}/prices")
@RequiredArgsConstructor
@Tag(name = "Prices")
@SecurityRequirement(name = "bearerAuth")
public class PriceController {

    private final PriceComparisonService priceComparisonService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "Products and prices", description = "Products bought in the last year, the last price paid and the cheapest store")
    public List<ProductPriceResponse> products(@PathVariable UUID environmentId, @AuthenticationPrincipal Jwt jwt) {
        return priceComparisonService.products(environmentId, userService.getOrCreateUser(jwt));
    }

    @GetMapping("/transactions/{transactionId}")
    @Operation(summary = "Prices of a receipt", description = "The receipt's lines that are known products, and where each is cheaper")
    public List<LinePriceResponse> receipt(@PathVariable UUID environmentId, @PathVariable UUID transactionId,
                                           @AuthenticationPrincipal Jwt jwt) {
        return priceComparisonService.lines(environmentId, transactionId, userService.getOrCreateUser(jwt));
    }
}
