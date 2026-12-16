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
@Tag(name = "Catalogue admin", description = "Platform admins verify shared stores")
@SecurityRequirement(name = "bearerAuth")
public class CatalogAdminController {

    private final CatalogAdminService catalogAdminService;
    private final UserService userService;

    @PutMapping("/stores/{storeId}/verification")
    @Operation(summary = "Verify a store", description = "Locks its badge, colours and logo for non-admins, or unlocks them")
    public StoreCatalogResponse verifyStore(@PathVariable UUID storeId,
                                            @RequestBody VerificationRequest request,
                                            @AuthenticationPrincipal Jwt jwt) {
        return catalogAdminService.verifyStore(storeId, request.isVerified(), userService.getOrCreateUser(jwt));
    }

}
