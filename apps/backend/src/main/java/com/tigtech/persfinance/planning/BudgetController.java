package com.tigtech.persfinance.planning;
import com.tigtech.persfinance.planning.api.UpdateBudgetDefinitionRequest;
import com.tigtech.persfinance.planning.api.CreateBudgetDefinitionRequest;
import com.tigtech.persfinance.planning.api.BudgetPeriodSummaryResponse;
import com.tigtech.persfinance.planning.api.BudgetDefinitionResponse;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.planning.api.BudgetService;
import com.tigtech.persfinance.planning.api.*;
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
@RequestMapping("/api/v1/environments/{environmentId}/budgets")
@RequiredArgsConstructor
@Tag(name = "Budgets", description = "Budget management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class BudgetController {

    private final BudgetService budgetService;
    private final UserService userService;

    @PostMapping("/definitions")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a budget definition")
    public BudgetDefinitionResponse createBudgetDefinition(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateBudgetDefinitionRequest request) {
        return budgetService.createBudgetDefinition(environmentId, request);
    }

    @GetMapping("/definitions")
    @Operation(summary = "List budget definitions")
    public List<BudgetDefinitionResponse> listBudgetDefinitions(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        return budgetService.listBudgetDefinitions(environmentId);
    }

    @PatchMapping("/definitions/{id}")
    @Operation(summary = "Update budget definition")
    public BudgetDefinitionResponse updateBudgetDefinition(
            @PathVariable UUID environmentId,
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateBudgetDefinitionRequest request) {
        return budgetService.updateBudgetDefinition(environmentId, id, request);
    }

    @DeleteMapping("/definitions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Deactivate budget definition")
    public void deactivateBudgetDefinition(
            @PathVariable UUID environmentId,
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt) {
        budgetService.deactivateBudgetDefinition(environmentId, id);
    }

    @GetMapping("/summary")
    @Operation(summary = "Get budget consumption summary for the current period")
    public List<BudgetPeriodSummaryResponse> getBudgetSummary(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        return budgetService.getBudgetSummary(environmentId);
    }
}
