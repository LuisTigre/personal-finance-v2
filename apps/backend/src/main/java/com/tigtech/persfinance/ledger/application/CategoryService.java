package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.api.CategoryResponse;
import com.tigtech.persfinance.ledger.api.UpdateCategoryRequest;
import com.tigtech.persfinance.ledger.api.CreateCategoryRequest;
import com.tigtech.persfinance.ledger.api.DeleteCategoryResponse;
import com.tigtech.persfinance.ledger.api.CategorySummaryResponse;

import com.tigtech.persfinance.identity.domain.User;

import java.util.List;
import java.time.Instant;
import java.util.UUID;

public interface CategoryService {
    List<CategoryResponse> listCategories(UUID environmentId, User user);
    List<CategorySummaryResponse> listCategorySummaries(UUID environmentId, Instant from, Instant to, User user);
    CategoryResponse getCategory(UUID environmentId, UUID categoryId, User user);
    CategoryResponse createCategory(UUID environmentId, User user, CreateCategoryRequest request);
    CategoryResponse updateCategory(UUID environmentId, UUID categoryId, User user, UpdateCategoryRequest request);
    DeleteCategoryResponse deleteCategory(UUID environmentId, UUID categoryId, User user);
}
