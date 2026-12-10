package com.tigtech.persfinance.analytics;

import com.tigtech.persfinance.analytics.api.Category;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.analytics.api.CategoryService;
import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.analytics.api.CategoryResponse;
import com.tigtech.persfinance.analytics.api.CategorySummaryResponse;
import com.tigtech.persfinance.analytics.api.CreateCategoryRequest;
import com.tigtech.persfinance.analytics.api.DeleteCategoryResponse;
import com.tigtech.persfinance.analytics.api.UpdateCategoryRequest;
import java.time.Instant;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/categories")
@RequiredArgsConstructor
@Tag(name = "Categories", description = "Category management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class CategoryController {

    private final CategoryService categoryService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List categories for environment")
    public List<CategoryResponse> listCategories(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return categoryService.listCategories(environmentId, user);
    }

    @GetMapping("/{categoryId}")
    @Operation(summary = "Get category details")
    public CategoryResponse getCategory(
            @PathVariable UUID environmentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return categoryService.getCategory(environmentId, categoryId, user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create category")
    public CategoryResponse createCategory(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateCategoryRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return categoryService.createCategory(environmentId, user, request);
    }

    @PutMapping("/{categoryId}")
    @Operation(summary = "Update category")
    public CategoryResponse updateCategory(
            @PathVariable UUID environmentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateCategoryRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return categoryService.updateCategory(environmentId, categoryId, user, request);
    }

    @DeleteMapping("/{categoryId}")
    @Operation(summary = "Delete category")
    public DeleteCategoryResponse deleteCategory(
            @PathVariable UUID environmentId,
            @PathVariable UUID categoryId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return categoryService.deleteCategory(environmentId, categoryId, user);
    }

    @GetMapping("/summary")
    @Operation(summary = "List category summaries for environment")
    public List<CategorySummaryResponse> listCategorySummaries(
            @PathVariable UUID environmentId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return categoryService.listCategorySummaries(environmentId, from, to, user);
    }
}
