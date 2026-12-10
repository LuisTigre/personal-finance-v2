package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@ActiveProfiles("test")
public class CategoryControllerIT {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext wac;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EnvironmentRepository environmentRepository;

    @Autowired
    private EnvironmentMemberRepository environmentMemberRepository;

    @Autowired
    private CategoryRepository categoryRepository;

        @Autowired
        private TransactionRepository transactionRepository;

        @Autowired
        private BudgetDefinitionRepository budgetDefinitionRepository;

        private final ObjectMapper objectMapper = new ObjectMapper();

    private User testUser;
    private User unauthorizedUser;
    private Environment testEnvironment;
    private UUID environmentId;

    @BeforeEach
    void setup() {
        this.mockMvc = webAppContextSetup(this.wac).apply(springSecurity()).build();

        // Clean up
        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        // Create test user
        testUser = User.builder()
                .displayName("Test User")
                .email("test@example.com")
                .authId("test-user-sub")
                .status(UserStatus.ACTIVE)
                .build();
        testUser = userRepository.save(testUser);

        // Create unauthorized user
        unauthorizedUser = User.builder()
                .displayName("Unauthorized User")
                .email("unauthorized@example.com")
                .authId("unauthorized-user-sub")
                .status(UserStatus.ACTIVE)
                .build();
        unauthorizedUser = userRepository.save(unauthorizedUser);

        // Create environment
        testEnvironment = Environment.builder()
                .name("Test Environment")
                .type(EnvironmentType.PERSONAL)
                .owner(testUser)
                .build();
        testEnvironment = environmentRepository.save(testEnvironment);
        environmentId = testEnvironment.getId();

        // Add test user as admin
        EnvironmentMember adminMember = EnvironmentMember.builder()
                .environment(testEnvironment)
                .user(testUser)
                .role(EnvironmentRole.ADMIN)
                .build();
        environmentMemberRepository.save(adminMember);

        // Add unauthorized user as read-only
        EnvironmentMember readMember = EnvironmentMember.builder()
                .environment(testEnvironment)
                .user(unauthorizedUser)
                .role(EnvironmentRole.WRITE)
                .build();
        environmentMemberRepository.save(readMember);
    }

    @Test
    void list_categories_without_auth_returns_401() throws Exception {
        mockMvc.perform(get("/api/v1/environments/{envId}/categories", environmentId)
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void list_categories_without_access_returns_403() throws Exception {
        mockMvc.perform(get("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-other-user")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());
    }

    @Test
    void list_categories_returns_top_level_categories() throws Exception {
        // Create top-level category
        Category topLevel = Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .emoji("🍔")
                .environment(testEnvironment)
                .build();
        topLevel = categoryRepository.save(topLevel);

        // Create subcategory (should not appear in top-level list)
        Category subCategory = Category.builder()
                .name("Restaurants")
                .type(TransactionType.EXPENSE)
                .emoji("🍽️")
                .parentCategory(topLevel)
                .environment(testEnvironment)
                .build();
        categoryRepository.save(subCategory);

        String response = mockMvc.perform(get("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Food"))
                .andExpect(jsonPath("$[0].subcategories.length()").value(1))
                .andExpect(jsonPath("$[0].subcategories[0].name").value("Restaurants"))
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(response).contains("Food").contains("Restaurants");
    }

    @Test
    void create_category_without_admin_role_returns_403() throws Exception {
        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Transport",
                "type", "EXPENSE",
                "emoji", "🚗"
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-member")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isForbidden());
    }

    @Test
    void create_category_with_admin_role_succeeds() throws Exception {
        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Transport",
                "type", "EXPENSE",
                "emoji", "🚗",
                "colorClass", "bg-cat-transport",
                "recurring", true
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Transport"))
                .andExpect(jsonPath("$.emoji").value("🚗"))
                .andExpect(jsonPath("$.colorClass").value("bg-cat-transport"))
                .andExpect(jsonPath("$.recurring").value(true))
                .andExpect(jsonPath("$.id").isNotEmpty());

        // Verify in database
        var categories = categoryRepository.findAllByEnvironmentId(environmentId);
        assertThat(categories).hasSize(1);
        assertThat(categories.get(0).getName()).isEqualTo("Transport");
                assertThat(categories.get(0).isRecurring()).isTrue();
    }

    @Test
    void create_income_category_with_admin_role_succeeds() throws Exception {
        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Freelance",
                "type", "INCOME",
                "emoji", "🧑‍💻",
                "colorClass", "bg-cat-income"
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Freelance"))
                .andExpect(jsonPath("$.type").value("INCOME"));

        var categories = categoryRepository.findAllByEnvironmentId(environmentId);
        assertThat(categories).hasSize(1);
        assertThat(categories.get(0).getType()).isEqualTo(TransactionType.INCOME);
    }

    @Test
    void create_category_restores_archived_category_with_same_name() throws Exception {
        Category archived = Category.builder()
                .name("Transport")
                .type(TransactionType.EXPENSE)
                .emoji("🚕")
                .colorClass("bg-old")
                .environment(testEnvironment)
                .active(false)
                .archivedAt(Instant.now())
                .build();
        archived = categoryRepository.save(archived);

        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Transport",
                "type", "EXPENSE",
                "emoji", "🚗",
                "colorClass", "bg-cat-transport"
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(archived.getId().toString()))
                .andExpect(jsonPath("$.name").value("Transport"))
                .andExpect(jsonPath("$.emoji").value("🚗"))
                .andExpect(jsonPath("$.active").value(true));

        var categories = categoryRepository.findAllByEnvironmentId(environmentId);
        assertThat(categories).hasSize(1);
        Category restored = categories.get(0);
        assertThat(restored.getId()).isEqualTo(archived.getId());
        assertThat(restored.isActive()).isTrue();
        assertThat(restored.getArchivedAt()).isNull();
        assertThat(restored.getEmoji()).isEqualTo("🚗");
        assertThat(restored.getColorClass()).isEqualTo("bg-cat-transport");
    }

    @Test
    void create_category_with_existing_active_name_returns_409() throws Exception {
        Category existing = Category.builder()
                .name("Transport")
                .type(TransactionType.EXPENSE)
                .environment(testEnvironment)
                .build();
        categoryRepository.save(existing);

        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Transport",
                "type", "EXPENSE",
                "emoji", "🚗"
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isConflict());

        assertThat(categoryRepository.findAllByEnvironmentId(environmentId)).hasSize(1);
    }

    @Test
    void create_category_missing_required_field_returns_400() throws Exception {
        String requestBody = objectMapper.writeValueAsString(Map.of(
                "type", "EXPENSE",
                "emoji", "🚗"
                // missing 'name'
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void create_subcategory_with_valid_parent() throws Exception {
        // Create parent category
        Category parent = Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .environment(testEnvironment)
                .build();
        parent = categoryRepository.save(parent);
        UUID parentId = parent.getId();

        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Restaurants",
                "type", "EXPENSE",
                "emoji", "🍽️",
                "parentCategoryId", parent.getId().toString()
        ));

        mockMvc.perform(post("/api/v1/environments/{envId}/categories", environmentId)
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Restaurants"))
                .andExpect(jsonPath("$.parentCategoryId").value(parent.getId().toString()));

        // Verify parent-child relationship in database
        var subcategories = categoryRepository.findAllByEnvironmentId(environmentId).stream()
                .filter(category -> category.getParentCategory() != null)
                .filter(category -> category.getParentCategory().getId().equals(parentId))
                .toList();
        assertThat(subcategories).hasSize(1);
        assertThat(subcategories.get(0).getName()).isEqualTo("Restaurants");
    }

    @Test
    void get_category_returns_category_with_subcategories() throws Exception {
        // Create parent with subcategories
        Category parent = Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .emoji("🍔")
                .environment(testEnvironment)
                .build();
        parent = categoryRepository.save(parent);

        Category sub1 = Category.builder()
                .name("Restaurants")
                .type(TransactionType.EXPENSE)
                .parentCategory(parent)
                .environment(testEnvironment)
                .build();
        categoryRepository.save(sub1);

        Category sub2 = Category.builder()
                .name("Groceries")
                .type(TransactionType.EXPENSE)
                .parentCategory(parent)
                .environment(testEnvironment)
                .build();
        categoryRepository.save(sub2);

        mockMvc.perform(get("/api/v1/environments/{envId}/categories/{catId}", environmentId, parent.getId())
                        .header("Authorization", "Bearer good-user")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Food"))
                .andExpect(jsonPath("$.subcategories.length()").value(2));
    }

    @Test
    void update_category_changes_fields() throws Exception {
        Category category = Category.builder()
                .name("Transport")
                .type(TransactionType.EXPENSE)
                .emoji("🚗")
                .environment(testEnvironment)
                .build();
        category = categoryRepository.save(category);

        String requestBody = objectMapper.writeValueAsString(Map.of(
                "name", "Vehicles",
                "emoji", "🚙",
                "colorClass", "bg-blue-500"
        ));

        mockMvc.perform(put("/api/v1/environments/{envId}/categories/{catId}", environmentId, category.getId())
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Vehicles"))
                .andExpect(jsonPath("$.emoji").value("🚙"))
                .andExpect(jsonPath("$.colorClass").value("bg-blue-500"));

        // Verify in database
        var updated = categoryRepository.findById(category.getId()).orElseThrow();
        assertThat(updated.getName()).isEqualTo("Vehicles");
        assertThat(updated.getEmoji()).isEqualTo("🚙");
    }

    @Test
    void update_category_can_change_type_to_income() throws Exception {
        Category category = Category.builder()
                .name("Consulting")
                .type(TransactionType.EXPENSE)
                .emoji("💼")
                .environment(testEnvironment)
                .build();
        category = categoryRepository.save(category);

        String requestBody = objectMapper.writeValueAsString(Map.of(
                "type", "INCOME"
        ));

        mockMvc.perform(put("/api/v1/environments/{envId}/categories/{catId}", environmentId, category.getId())
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("INCOME"));

        var updated = categoryRepository.findById(category.getId()).orElseThrow();
        assertThat(updated.getType()).isEqualTo(TransactionType.INCOME);
    }

    @Test
    void delete_category_removes_from_database() throws Exception {
        Category category = Category.builder()
                .name("Utilities")
                .type(TransactionType.EXPENSE)
                .environment(testEnvironment)
                .build();
        category = categoryRepository.save(category);

        mockMvc.perform(delete("/api/v1/environments/{envId}/categories/{catId}", environmentId, category.getId())
                        .header("Authorization", "Bearer good-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryId").value(category.getId().toString()))
                .andExpect(jsonPath("$.outcome").value("DELETED"))
                .andExpect(jsonPath("$.active").value(false));

        // Verify deleted from database
        assertThat(categoryRepository.findById(category.getId())).isEmpty();
    }

    @Test
    void delete_category_with_transactions_deactivates_instead_of_deleting() throws Exception {
        Category category = Category.builder()
                .name("Utilities")
                .type(TransactionType.EXPENSE)
                .environment(testEnvironment)
                .build();
        category = categoryRepository.save(category);

        Transaction transaction = Transaction.builder()
                .type(TransactionType.EXPENSE)
                .amount(new BigDecimal("99.99"))
                .currency("USD")
                .transactionDate(Instant.now())
                .category(category)
                .environment(testEnvironment)
                .createdBy(testUser)
                .build();
        transactionRepository.save(transaction);

        mockMvc.perform(delete("/api/v1/environments/{envId}/categories/{catId}", environmentId, category.getId())
                        .header("Authorization", "Bearer good-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryId").value(category.getId().toString()))
                .andExpect(jsonPath("$.outcome").value("DEACTIVATED"))
                .andExpect(jsonPath("$.active").value(false));

        Category updated = categoryRepository.findById(category.getId()).orElseThrow();
        assertThat(updated.isActive()).isFalse();
        assertThat(updated.getArchivedAt()).isNotNull();
    }

    @Test
    void delete_category_with_budget_only_deletes_permanently() throws Exception {
        Category category = Category.builder()
                .name("Subscriptions")
                .type(TransactionType.EXPENSE)
                .environment(testEnvironment)
                .build();
        category = categoryRepository.save(category);

        BudgetDefinition budgetDefinition = BudgetDefinition.builder()
                .environment(testEnvironment)
                .category(category)
                .name("Subscriptions")
                .currency("USD")
                .periodType(BudgetPeriodType.MONTHLY)
                .limitAmount(new BigDecimal("300.00"))
                .active(true)
                .build();
        budgetDefinition = budgetDefinitionRepository.save(budgetDefinition);

        mockMvc.perform(delete("/api/v1/environments/{envId}/categories/{catId}", environmentId, category.getId())
                        .header("Authorization", "Bearer good-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryId").value(category.getId().toString()))
                .andExpect(jsonPath("$.outcome").value("DELETED"))
                .andExpect(jsonPath("$.active").value(false));

        assertThat(categoryRepository.findById(category.getId())).isEmpty();
        assertThat(budgetDefinitionRepository.findById(budgetDefinition.getId())).isEmpty();
    }

    @Test
    void delete_category_cascades_to_subcategories() throws Exception {
        // Create parent with subcategories
        Category parent = Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .environment(testEnvironment)
                .build();
        parent = categoryRepository.save(parent);

        Category sub1 = Category.builder()
                .name("Restaurants")
                .type(TransactionType.EXPENSE)
                .parentCategory(parent)
                .environment(testEnvironment)
                .build();
        sub1 = categoryRepository.save(sub1);

        Category sub2 = Category.builder()
                .name("Groceries")
                .type(TransactionType.EXPENSE)
                .parentCategory(parent)
                .environment(testEnvironment)
                .build();
        sub2 = categoryRepository.save(sub2);

        // Delete parent
        mockMvc.perform(delete("/api/v1/environments/{envId}/categories/{catId}", environmentId, parent.getId())
                        .header("Authorization", "Bearer good-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryId").value(parent.getId().toString()))
                .andExpect(jsonPath("$.outcome").value("DELETED"));

        // Verify parent and subcategories deleted
        assertThat(categoryRepository.findById(parent.getId())).isEmpty();
        assertThat(categoryRepository.findById(sub1.getId())).isEmpty();
        assertThat(categoryRepository.findById(sub2.getId())).isEmpty();
    }

    @TestConfiguration
    static class TestConfig {
        @Bean
        @Primary
        JwtDecoder jwtDecoder() {
            return token -> {
                if (token == null || token.isBlank()) throw new BadJwtException("empty");
                if ("good-user".equals(token)) {
                    Map<String, Object> claims = new HashMap<>();
                    claims.put("sub", "test-user-sub");
                    claims.put("preferred_username", "testuser");
                    claims.put("email", "test@example.com");
                    Map<String, Object> realmAccess = new HashMap<>();
                    realmAccess.put("roles", new String[]{"user"});
                    claims.put("realm_access", realmAccess);
                    Instant now = Instant.now();
                    return new Jwt(token, now, now.plusSeconds(600), Map.of("alg", "RS256"), claims);
                }
                if ("good-member".equals(token)) {
                    Map<String, Object> claims = new HashMap<>();
                    claims.put("sub", "unauthorized-user-sub");
                    claims.put("preferred_username", "memberuser");
                    claims.put("email", "unauthorized@example.com");
                    Map<String, Object> realmAccess = new HashMap<>();
                    realmAccess.put("roles", new String[]{"user"});
                    claims.put("realm_access", realmAccess);
                    Instant now = Instant.now();
                    return new Jwt(token, now, now.plusSeconds(600), Map.of("alg", "RS256"), claims);
                }
                if ("good-other-user".equals(token)) {
                    Map<String, Object> claims = new HashMap<>();
                    claims.put("sub", "other-user-sub");
                    claims.put("preferred_username", "otheruser");
                    claims.put("email", "other@example.com");
                    Map<String, Object> realmAccess = new HashMap<>();
                    realmAccess.put("roles", new String[]{"user"});
                    claims.put("realm_access", realmAccess);
                    Instant now = Instant.now();
                    return new Jwt(token, now, now.plusSeconds(600), Map.of("alg", "RS256"), claims);
                }
                throw new BadJwtException("invalid token");
            };
        }
    }
}
