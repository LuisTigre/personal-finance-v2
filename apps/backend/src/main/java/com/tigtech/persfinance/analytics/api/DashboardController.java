package com.tigtech.persfinance.analytics.api;
import com.tigtech.persfinance.analytics.application.DashboardService;

import com.tigtech.persfinance.identity.application.EnvironmentAccess;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/dashboards")
@RequiredArgsConstructor
@Tag(name = "Dashboards", description = "Analytics and overview dashboards within an environment")
@SecurityRequirement(name = "bearerAuth")
public class DashboardController {

    private final DashboardService dashboardService;
    private final UserService userService;
    private final EnvironmentAccess environmentAccess;

    @GetMapping("/overview")
    @Operation(summary = "Get dashboard overview")
    public ResponseEntity<DashboardOverviewResponse> getOverview(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        environmentAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));

        LocalDate endDate = (to != null) ? to : LocalDate.now();
        LocalDate startDate = (from != null) ? from : LocalDate.now().with(TemporalAdjusters.firstDayOfMonth());

        return ResponseEntity.ok(dashboardService.getOverview(environmentId, startDate, endDate));
    }

    @GetMapping("/budgets")
    @Operation(summary = "Get budgets dashboard summary")
    public ResponseEntity<DashboardBudgetsResponse> getBudgetsDashboard(@PathVariable UUID environmentId,
                                                                    @AuthenticationPrincipal Jwt jwt) {
        environmentAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));
        return ResponseEntity.ok(dashboardService.getBudgetsDashboard(environmentId));
    }

    @GetMapping("/analytics")
    @Operation(summary = "Get analytics data (spending/income charts)")
    public ResponseEntity<DashboardAnalyticsResponse> getAnalytics(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        environmentAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));

        LocalDate endDate = (to != null) ? to : LocalDate.now();
        LocalDate startDate = (from != null) ? from : LocalDate.now().minusMonths(3);

        return ResponseEntity.ok(dashboardService.getAnalytics(environmentId, startDate, endDate));
    }
}
