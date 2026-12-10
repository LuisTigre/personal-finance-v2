package com.tigtech.persfinance.planning;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.planning.api.GoalService;
import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.planning.api.CreateGoalRequest;
import com.tigtech.persfinance.planning.api.GoalResponse;
import com.tigtech.persfinance.planning.api.UpdateGoalRequest;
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
@RequestMapping("/api/v1/environments/{environmentId}/goals")
@RequiredArgsConstructor
@Tag(name = "Goals", description = "Savings goal management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class GoalController {

    private final GoalService goalService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List goals for environment")
    public List<GoalResponse> listGoals(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return goalService.listGoals(environmentId, user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new goal")
    public GoalResponse createGoal(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateGoalRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return goalService.createGoal(environmentId, user, request);
    }

    @PutMapping("/{goalId}")
    @Operation(summary = "Update a goal")
    public GoalResponse updateGoal(
            @PathVariable UUID environmentId,
            @PathVariable UUID goalId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody UpdateGoalRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return goalService.updateGoal(environmentId, goalId, user, request);
    }

    @DeleteMapping("/{goalId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a goal")
    public void deleteGoal(
            @PathVariable UUID environmentId,
            @PathVariable UUID goalId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        goalService.deleteGoal(environmentId, goalId, user);
    }
}
