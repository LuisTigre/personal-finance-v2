package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.ledger.application.BankService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/banks")
@RequiredArgsConstructor
@Tag(name = "Banks", description = "Canonical bank registry")
@SecurityRequirement(name = "bearerAuth")
public class BankController {

    private final BankService bankService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List banks", description = "Lists every bank in the canonical registry")
    public List<BankResponse> listBanks(@AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return bankService.listBanks();
    }

    @GetMapping("/code/{externalId}")
    @Operation(summary = "Get bank by external id")
    public BankResponse getBankByCode(
            @PathVariable String externalId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return bankService.getBankByExternalId(externalId);
    }

    @GetMapping("/{bankId}")
    @Operation(summary = "Get bank by id")
    public BankResponse getBank(
            @PathVariable UUID bankId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return bankService.getBank(bankId);
    }

    @PatchMapping("/{bankId}")
    @Operation(summary = "Update a bank acronym")
    public BankResponse updateBank(
            @PathVariable UUID bankId,
            @RequestBody UpdateBankRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return bankService.updateBank(bankId, request);
    }
}
