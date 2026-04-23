package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.domain.EnvironmentMember;
import com.tigtech.persfinance.domain.EnvironmentRole;
import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.repository.BudgetDefinitionRepository;
import com.tigtech.persfinance.repository.CategoryRepository;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.repository.TransactionItemRepository;
import com.tigtech.persfinance.repository.TransactionRepository;
import com.tigtech.persfinance.service.CategoryService;
import com.tigtech.persfinance.web.dto.CategoryResponse;
import com.tigtech.persfinance.web.dto.CreateCategoryRequest;
import com.tigtech.persfinance.web.dto.DeleteCategoryResponse;
import com.tigtech.persfinance.web.dto.UpdateCategoryRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class CategoryServiceImpl implements CategoryService {

    private static final String DELETE_OUTCOME_DELETED = "DELETED";
    private static final String DELETE_OUTCOME_DEACTIVATED = "DEACTIVATED";

    private final CategoryRepository categoryRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final TransactionRepository transactionRepository;
    private final TransactionItemRepository transactionItemRepository;
    private final BudgetDefinitionRepository budgetDefinitionRepository;

    @Override
    @Transactional(readOnly = true)
    public List<CategoryResponse> listCategories(UUID environmentId, User user) {
        requireReadAccess(environmentId, user.getId());

        return categoryRepository.findAllByEnvironmentId(environmentId).stream()
            .filter(Category::isActive)
                .filter(cat -> cat.getParentCategory() == null) // Only top-level categories
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryResponse getCategory(UUID environmentId, UUID categoryId, User user) {
        requireReadAccess(environmentId, user.getId());

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Category does not belong to this environment");
        }

        return mapToResponse(category);
    }

    @Override
    public CategoryResponse createCategory(UUID environmentId, User user, CreateCategoryRequest request) {
        requireAdminAccess(environmentId, user.getId());

        var environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        Category parentCategory = null;
        if (request.getParentCategoryId() != null) {
            parentCategory = categoryRepository.findById(request.getParentCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Parent category not found"));
            
            if (!parentCategory.getEnvironment().getId().equals(environmentId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Parent category does not belong to this environment");
            }
        }

        UUID parentCategoryId = parentCategory != null ? parentCategory.getId() : null;
        Category matchingCategory = categoryRepository.findMatchingCategory(
                        environmentId,
                        request.getName().trim(),
                        request.getType(),
                        parentCategoryId)
                .orElse(null);

        if (matchingCategory != null) {
            if (matchingCategory.isActive()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Category with this name already exists in this environment");
            }

            matchingCategory.setActive(true);
            matchingCategory.setArchivedAt(null);
            matchingCategory.setName(request.getName().trim());
            matchingCategory.setType(request.getType());
            matchingCategory.setEmoji(request.getEmoji());
            matchingCategory.setColorClass(request.getColorClass());
            matchingCategory.setRecurring(Boolean.TRUE.equals(request.getRecurring()));
            matchingCategory.setParentCategory(parentCategory);

            matchingCategory = categoryRepository.save(matchingCategory);
            return mapToResponse(matchingCategory);
        }

        Category category = Category.builder()
                .name(request.getName().trim())
                .type(request.getType())
                .emoji(request.getEmoji())
                .colorClass(request.getColorClass())
                .recurring(Boolean.TRUE.equals(request.getRecurring()))
                .environment(environment)
                .parentCategory(parentCategory)
                .build();

        category = categoryRepository.save(category);
        return mapToResponse(category);
    }

    @Override
    public CategoryResponse updateCategory(UUID environmentId, UUID categoryId, User user, UpdateCategoryRequest request) {
        requireAdminAccess(environmentId, user.getId());

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Category does not belong to this environment");
        }

        if (request.getName() != null && !request.getName().isBlank()) {
            category.setName(request.getName().trim());
        }

        if (request.getEmoji() != null) {
            category.setEmoji(request.getEmoji());
        }

        if (request.getColorClass() != null) {
            category.setColorClass(request.getColorClass());
        }

        if (request.getRecurring() != null) {
            category.setRecurring(request.getRecurring());
        }

        if (request.getType() != null) {
            category.setType(request.getType());
        }

        category = categoryRepository.save(category);
        return mapToResponse(category);
    }

    @Override
    public DeleteCategoryResponse deleteCategory(UUID environmentId, UUID categoryId, User user) {
        requireAdminAccess(environmentId, user.getId());

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Category does not belong to this environment");
        }

        Set<UUID> categoryIds = new LinkedHashSet<>();
        collectCategoryIds(category, categoryIds);

        boolean hasReferences = transactionRepository.existsByCategoryIdIn(categoryIds)
            || transactionItemRepository.existsByCategoryIdIn(categoryIds)
            || budgetDefinitionRepository.existsByCategoryIdIn(categoryIds);

        if (hasReferences) {
            archiveCategoryTree(category, Instant.now());
            categoryRepository.save(category);
            return DeleteCategoryResponse.builder()
                .categoryId(categoryId)
                .outcome(DELETE_OUTCOME_DEACTIVATED)
                .active(false)
                .message("Category was archived because it has related transaction or budget records")
                .build();
        }

        // Delete cascades to subcategories due to orphanRemoval = true
        categoryRepository.delete(category);
        return DeleteCategoryResponse.builder()
            .categoryId(categoryId)
            .outcome(DELETE_OUTCOME_DELETED)
            .active(false)
            .message("Category was permanently deleted")
            .build();
    }

    private void requireReadAccess(UUID envId, UUID userId) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private void requireAdminAccess(UUID envId, UUID userId) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));

        if (member.getRole() != EnvironmentRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
        }
    }

    private CategoryResponse mapToResponse(Category category) {
        return CategoryResponse.builder()
                .id(category.getId())
                .name(category.getName())
                .type(category.getType())
                .emoji(category.getEmoji())
                .colorClass(category.getColorClass())
                .recurring(category.isRecurring())
                .active(category.isActive())
                .parentCategoryId(category.getParentCategory() != null ? category.getParentCategory().getId() : null)
                .subcategories(category.getSubcategories() != null 
                        ? category.getSubcategories().stream()
                                .filter(Category::isActive)
                                .map(this::mapToResponse)
                                .collect(Collectors.toSet())
                        : java.util.Collections.emptySet())
                .build();
    }

    private void collectCategoryIds(Category category, Set<UUID> categoryIds) {
        categoryIds.add(category.getId());
        if (category.getSubcategories() == null) {
            return;
        }

        for (Category subcategory : category.getSubcategories()) {
            collectCategoryIds(subcategory, categoryIds);
        }
    }

    private void archiveCategoryTree(Category category, Instant archivedAt) {
        category.setActive(false);
        category.setArchivedAt(archivedAt);

        if (category.getSubcategories() == null) {
            return;
        }

        for (Category subcategory : category.getSubcategories()) {
            archiveCategoryTree(subcategory, archivedAt);
        }
    }
}
