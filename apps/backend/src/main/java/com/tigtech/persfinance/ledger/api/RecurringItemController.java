package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.application.RecurringItemService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}")
@RequiredArgsConstructor
@Tag(name = "Recurring items", description = "Recurring bills, subscriptions and income, and the transactions that pay them")
@SecurityRequirement(name = "bearerAuth")
public class RecurringItemController {

    private final RecurringItemService recurringItemService;
    private final UserService userService;

    @GetMapping("/recurring-items")
    @Operation(summary = "List recurring items", description = "By next date, each with its payments of the last 13 months")
    public List<RecurringItemResponse> list(@PathVariable UUID environmentId, @AuthenticationPrincipal Jwt jwt) {
        return recurringItemService.list(environmentId, userService.getOrCreateUser(jwt));
    }

    @PostMapping("/recurring-items")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a recurring item")
    public RecurringItemResponse create(@PathVariable UUID environmentId, @AuthenticationPrincipal Jwt jwt,
                                        @Valid @RequestBody RecurringItemRequest request) {
        return recurringItemService.create(environmentId, userService.getOrCreateUser(jwt), request);
    }

    @PutMapping("/recurring-items/{itemId}")
    @Operation(summary = "Edit a recurring item")
    public RecurringItemResponse update(@PathVariable UUID environmentId, @PathVariable UUID itemId,
                                        @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RecurringItemRequest request) {
        return recurringItemService.update(environmentId, itemId, userService.getOrCreateUser(jwt), request);
    }

    @DeleteMapping("/recurring-items/{itemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a recurring item", description = "Its transactions are kept, without the link")
    public void delete(@PathVariable UUID environmentId, @PathVariable UUID itemId, @AuthenticationPrincipal Jwt jwt) {
        recurringItemService.delete(environmentId, itemId, userService.getOrCreateUser(jwt));
    }

    @PutMapping("/transactions/{transactionId}/recurring")
    @Operation(summary = "Link a transaction to the recurring item it pays", description = "Moves the item's next date past the payment")
    public RecurringItemResponse link(@PathVariable UUID environmentId, @PathVariable UUID transactionId,
                                      @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody LinkRecurringRequest request) {
        return recurringItemService.link(environmentId, transactionId, userService.getOrCreateUser(jwt), request);
    }

    @DeleteMapping("/transactions/{transactionId}/recurring")
    @Operation(summary = "Unlink a transaction from its recurring item")
    public RecurringItemResponse unlink(@PathVariable UUID environmentId, @PathVariable UUID transactionId,
                                        @AuthenticationPrincipal Jwt jwt) {
        return recurringItemService.unlink(environmentId, transactionId, userService.getOrCreateUser(jwt));
    }
}
