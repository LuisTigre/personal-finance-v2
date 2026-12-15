package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.application.DebtTypeService;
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
@RequestMapping("/api/v1/environments/{environmentId}/debt-types")
@RequiredArgsConstructor
@Tag(name = "Debt types", description = "Kinds of debt (Personal, Mortgage, ...) used to group debt accounts")
@SecurityRequirement(name = "bearerAuth")
public class DebtTypeController {

    private final DebtTypeService debtTypeService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List debt types", description = "In display order, with how many debt accounts use each")
    public List<DebtTypeResponse> list(@PathVariable UUID environmentId, @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return debtTypeService.list(environmentId, user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a debt type")
    public DebtTypeResponse create(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody DebtTypeRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return debtTypeService.create(environmentId, user, request);
    }

    @PutMapping("/{debtTypeId}")
    @Operation(summary = "Rename or reorder a debt type")
    public DebtTypeResponse update(
            @PathVariable UUID environmentId,
            @PathVariable UUID debtTypeId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody DebtTypeRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return debtTypeService.update(environmentId, debtTypeId, user, request);
    }

    @DeleteMapping("/{debtTypeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a debt type", description = "Its debt accounts are kept, without a type")
    public void delete(
            @PathVariable UUID environmentId,
            @PathVariable UUID debtTypeId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        debtTypeService.delete(environmentId, debtTypeId, user);
    }
}
