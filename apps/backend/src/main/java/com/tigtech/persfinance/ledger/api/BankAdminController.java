package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.ledger.application.BankService;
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

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/banks")
@RequiredArgsConstructor
@Tag(name = "Catalogue admin", description = "Platform admins verify shared banks and stores")
@SecurityRequirement(name = "bearerAuth")
public class BankAdminController {

    private final BankService bankService;
    private final com.tigtech.persfinance.ledger.application.BankAdminService bankAdminService;
    private final UserService userService;

    @PutMapping("/{bankId}/verification")
    @Operation(summary = "Verify a bank", description = "Locks its badge and logo for non-admins, or unlocks them. Body: {\"verified\": true}")
    public BankResponse verifyBank(@PathVariable UUID bankId,
                                   @RequestBody Map<String, Boolean> body,
                                   @AuthenticationPrincipal Jwt jwt) {
        boolean verified = Boolean.TRUE.equals(body == null ? null : body.get("verified"));
        return bankService.setVerified(bankId, verified, userService.getOrCreateUser(jwt));
    }

    @org.springframework.web.bind.annotation.GetMapping
    @Operation(summary = "Banks for admins", description = "With how many accounts use each; optionally one country or a search")
    public java.util.List<BankAdminResponse> list(@org.springframework.web.bind.annotation.RequestParam(required = false) String q,
                                                  @org.springframework.web.bind.annotation.RequestParam(required = false) String country,
                                                  @AuthenticationPrincipal Jwt jwt) {
        return bankAdminService.list(q, country, userService.getOrCreateUser(jwt));
    }

    @org.springframework.web.bind.annotation.PostMapping
    @Operation(summary = "Add a bank", description = "Starts verified. Country is required")
    public org.springframework.http.ResponseEntity<BankAdminResponse> create(@RequestBody AdminBankRequest request,
                                                                             @AuthenticationPrincipal Jwt jwt) {
        return org.springframework.http.ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
                .body(bankAdminService.create(request, userService.getOrCreateUser(jwt)));
    }

    @org.springframework.web.bind.annotation.PatchMapping("/{bankId}")
    @Operation(summary = "Edit a bank", description = "Name, badge, country, currency, SWIFT, colours or logo, for every user")
    public BankAdminResponse update(@PathVariable UUID bankId, @RequestBody AdminBankRequest request,
                                    @AuthenticationPrincipal Jwt jwt) {
        return bankAdminService.update(bankId, request, userService.getOrCreateUser(jwt));
    }
}
