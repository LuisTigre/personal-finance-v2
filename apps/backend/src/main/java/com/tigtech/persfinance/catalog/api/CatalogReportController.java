package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.CatalogReportService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/catalog/reports")
@RequiredArgsConstructor
@Tag(name = "Catalogue reports", description = "Users report a wrong logo or name on a bank or store")
@SecurityRequirement(name = "bearerAuth")
public class CatalogReportController {

    private final CatalogReportService catalogReportService;
    private final UserService userService;

    @PostMapping
    @Operation(summary = "Report a problem", description = "Reporting the same entry again updates your open report")
    public CatalogReportResponse report(@RequestBody CreateCatalogReportRequest request, @AuthenticationPrincipal Jwt jwt) {
        return catalogReportService.report(userService.getOrCreateUser(jwt), request);
    }
}
