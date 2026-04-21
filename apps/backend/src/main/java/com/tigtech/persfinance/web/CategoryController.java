package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.repository.CategoryRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/categories")
@RequiredArgsConstructor
@Tag(name = "Categories", description = "Category management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class CategoryController {

    private final CategoryRepository categoryRepository;

    @GetMapping
    @Operation(summary = "List categories for environment")
    public List<Category> getCategories(@PathVariable UUID environmentId) {
        return categoryRepository.findAllByEnvironmentId(environmentId);
    }

    @PostMapping
    @Operation(summary = "Create category")
    public Category createCategory(@PathVariable UUID environmentId, @RequestBody Category category) {
        // Simple implementation for now
        return categoryRepository.save(category);
    }
}
