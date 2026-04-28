package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.web.dto.DeleteCategoryResponse;
import com.tigtech.persfinance.web.dto.CategoryResponse;
import com.tigtech.persfinance.web.dto.CategorySummaryResponse;
import com.tigtech.persfinance.web.dto.CreateCategoryRequest;
import com.tigtech.persfinance.web.dto.UpdateCategoryRequest;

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
