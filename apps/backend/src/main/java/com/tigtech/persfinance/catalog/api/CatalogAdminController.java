package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.CatalogAdminService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Catalogue admin", description = "Platform admins look after the shared store and bank catalogue")
@SecurityRequirement(name = "bearerAuth")
public class CatalogAdminController {

    private final CatalogAdminService catalogAdminService;
    private final com.tigtech.persfinance.catalog.application.CatalogTaskService catalogTaskService;
    private final com.tigtech.persfinance.catalog.application.CatalogReportService catalogReportService;
    private final UserService userService;
    private final com.tigtech.persfinance.catalog.application.CatalogOverviewService catalogOverviewService;

    @PutMapping("/stores/{storeId}/verification")
    @Operation(summary = "Verify a store", description = "Locks its badge, colours and logo for non-admins, or unlocks them")
    public StoreCatalogResponse verifyStore(@PathVariable UUID storeId,
                                            @RequestBody VerificationRequest request,
                                            @AuthenticationPrincipal Jwt jwt) {
        return catalogAdminService.verifyStore(storeId, request.isVerified(), userService.getOrCreateUser(jwt));
    }


    @org.springframework.web.bind.annotation.PatchMapping("/stores/{storeId}")
    @Operation(summary = "Edit a store", description = "Name, badge, colours, logo or country, for every user")
    public StoreCatalogResponse updateStore(@PathVariable UUID storeId,
                                            @RequestBody UpdateStoreRequest request,
                                            @AuthenticationPrincipal Jwt jwt) {
        return catalogAdminService.updateStore(storeId, request, userService.getOrCreateUser(jwt));
    }

    @org.springframework.web.bind.annotation.GetMapping("/catalog-tasks")
    @Operation(summary = "Catalogue to-do list", description = "Reported entries, missing logos, and unverified logos to review")
    public CatalogTasksResponse tasks(@AuthenticationPrincipal Jwt jwt) {
        return catalogTaskService.tasks(userService.getOrCreateUser(jwt));
    }

    @PutMapping("/reports/{reportId}")
    @Operation(summary = "Close a report", description = "RESOLVED or REJECTED; closes every open report on the same entry")
    public java.util.List<CatalogReportResponse> closeReport(@PathVariable UUID reportId,
                                                             @RequestBody ResolveReportRequest request,
                                                             @AuthenticationPrincipal Jwt jwt) {
        return catalogReportService.close(reportId, request.getStatus(), userService.getOrCreateUser(jwt));
    }

    @org.springframework.web.bind.annotation.GetMapping("/catalog-overview")
    @Operation(summary = "Admin start page", description = "Stores, rules, banks and accounts per country, and waiting work. Counts only")
    public CatalogOverviewResponse overview(@AuthenticationPrincipal Jwt jwt) {
        return catalogOverviewService.overview(userService.getOrCreateUser(jwt));
    }
}
