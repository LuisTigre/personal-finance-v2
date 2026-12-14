package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.application.AccountService;
import com.tigtech.persfinance.ledger.application.TransactionService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/accounts")
@RequiredArgsConstructor
@Tag(name = "Accounts", description = "Financial account management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class AccountController {

    private final AccountService accountService;
    private final UserService userService;
    private final TransactionService transactionService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new account", description = "Creates an account linked to the specified environment")
    public AccountResponse createAccount(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateAccountRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return accountService.createAccount(environmentId, user, request);
    }

    @GetMapping
    @Operation(summary = "List accounts", description = "Lists all accounts within the specified environment")
    public List<AccountResponse> getAccounts(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return accountService.getAccountsForEnvironment(environmentId, user);
    }

    @GetMapping("/{accountId}")
    @Operation(summary = "Get account details")
    public AccountResponse getAccountDetails(
            @PathVariable UUID environmentId,
            @PathVariable UUID accountId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return accountService.getAccountDetails(environmentId, accountId, user);
    }

    @PutMapping("/{accountId}")
    @Operation(summary = "Update account")
    public AccountResponse updateAccount(
            @PathVariable UUID environmentId,
            @PathVariable UUID accountId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateAccountRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return accountService.updateAccount(environmentId, accountId, user, request);
    }

    @DeleteMapping("/{accountId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete account")
    public void deleteAccount(
            @PathVariable UUID environmentId,
            @PathVariable UUID accountId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        accountService.deleteAccount(environmentId, accountId, user);
    }

    @PostMapping("/{accountId}/balance-adjustment")
    @Operation(summary = "Adjust balance to the real one",
            description = "Records the difference as a 'Balance adjustment' transaction (not spending, not income). 204 when nothing changes.")
    public ResponseEntity<TransactionResponse> adjustBalance(
            @PathVariable UUID environmentId,
            @PathVariable UUID accountId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody BalanceAdjustmentRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.adjustBalance(environmentId, accountId, user, request.getBalance())
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
