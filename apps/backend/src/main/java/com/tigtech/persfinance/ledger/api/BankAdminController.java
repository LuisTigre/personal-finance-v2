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
    private final UserService userService;

    @PutMapping("/{bankId}/verification")
    @Operation(summary = "Verify a bank", description = "Locks its badge and logo for non-admins, or unlocks them. Body: {\"verified\": true}")
    public BankResponse verifyBank(@PathVariable UUID bankId,
                                   @RequestBody Map<String, Boolean> body,
                                   @AuthenticationPrincipal Jwt jwt) {
        boolean verified = Boolean.TRUE.equals(body == null ? null : body.get("verified"));
        return bankService.setVerified(bankId, verified, userService.getOrCreateUser(jwt));
    }
}
