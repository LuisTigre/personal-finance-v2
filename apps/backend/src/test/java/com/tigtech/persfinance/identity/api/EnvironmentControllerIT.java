package com.tigtech.persfinance.identity.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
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

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@ActiveProfiles("test")
class EnvironmentControllerIT {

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
    private BudgetDefinitionRepository budgetDefinitionRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User user;
    private Environment environment;
    private Category category;

    @BeforeEach
    void setup() {
        this.mockMvc = webAppContextSetup(this.wac).apply(springSecurity()).build();

        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        user = userRepository.save(User.builder()
                .displayName("Environment Admin")
                .email("admin@example.com")
                .authId("test-user-sub")
                .status(UserStatus.ACTIVE)
                .build());

        environment = environmentRepository.save(Environment.builder()
                .name("Personal Workspace")
                .type(EnvironmentType.PERSONAL)
                .baseCurrency("USD")
                .owner(user)
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(environment)
                .user(user)
                .role(EnvironmentRole.ADMIN)
                .build());

        category = categoryRepository.save(Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .environment(environment)
                .active(true)
                .build());
    }

    @Test
    void update_environment_currency_with_transactions_is_blocked() throws Exception {
        BudgetDefinition activeBudget = budgetDefinitionRepository.save(BudgetDefinition.builder()
                .environment(environment)
                .category(category)
                .name("Food Budget")
                .currency("USD")
                .periodType(BudgetPeriodType.MONTHLY)
                .limitAmount(new BigDecimal("500.00"))
                .active(true)
                .build());

        transactionRepository.save(Transaction.builder()
                .environment(environment)
                .createdBy(user)
                .category(category)
                .type(TransactionType.EXPENSE)
                .amount(new BigDecimal("42.00"))
                .currency("USD")
                .transactionDate(Instant.now())
                .build());

        Map<String, Object> request = new HashMap<>();
        request.put("name", "Personal Workspace");
        request.put("type", "PERSONAL");
        request.put("baseCurrency", "EUR");

        mockMvc.perform(put("/api/v1/environments/{environmentId}", environment.getId())
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());

        Environment reloadedEnvironment = environmentRepository.findById(environment.getId()).orElseThrow();
        BudgetDefinition reloadedBudget = budgetDefinitionRepository.findById(activeBudget.getId()).orElseThrow();

        assertThat(reloadedEnvironment.getBaseCurrency()).isEqualTo("USD");
        assertThat(reloadedBudget.getCurrency()).isEqualTo("USD");
    }

    @Test
    void update_environment_currency_without_transactions_syncs_all_budgets() throws Exception {
        BudgetDefinition activeBudget = budgetDefinitionRepository.save(BudgetDefinition.builder()
                .environment(environment)
                .category(category)
                .name("Food Budget")
                .currency("USD")
                .periodType(BudgetPeriodType.MONTHLY)
                .limitAmount(new BigDecimal("500.00"))
                .active(true)
                .build());

        BudgetDefinition inactiveBudget = budgetDefinitionRepository.save(BudgetDefinition.builder()
                .environment(environment)
                .category(category)
                .name("Old Food Budget")
                .currency("USD")
                .periodType(BudgetPeriodType.MONTHLY)
                .limitAmount(new BigDecimal("300.00"))
                .active(false)
                .build());

        Map<String, Object> request = new HashMap<>();
        request.put("name", "Personal Workspace");
        request.put("type", "PERSONAL");
        request.put("baseCurrency", "EUR");

        mockMvc.perform(put("/api/v1/environments/{environmentId}", environment.getId())
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.baseCurrency").value("EUR"));

        Environment reloadedEnvironment = environmentRepository.findById(environment.getId()).orElseThrow();
        BudgetDefinition reloadedActiveBudget = budgetDefinitionRepository.findById(activeBudget.getId()).orElseThrow();
        BudgetDefinition reloadedInactiveBudget = budgetDefinitionRepository.findById(inactiveBudget.getId()).orElseThrow();

        assertThat(reloadedEnvironment.getBaseCurrency()).isEqualTo("EUR");
        assertThat(reloadedActiveBudget.getCurrency()).isEqualTo("EUR");
        assertThat(reloadedInactiveBudget.getCurrency()).isEqualTo("EUR");
    }

    @Test
    void create_second_personal_workspace_is_blocked() throws Exception {
        Map<String, Object> request = new HashMap<>();
        request.put("name", "Another Personal");
        request.put("type", "PERSONAL");
        request.put("baseCurrency", "PLN");

        mockMvc.perform(post("/api/v1/environments")
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict());
    }

    @Test
    void create_shared_workspace_is_allowed_when_personal_exists() throws Exception {
        Map<String, Object> request = new HashMap<>();
        request.put("name", "Shared Family");
        request.put("type", "SHARED");
        request.put("baseCurrency", "PLN");

        mockMvc.perform(post("/api/v1/environments")
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("SHARED"));
    }

    @Test
    void update_shared_workspace_to_personal_is_blocked_when_personal_exists() throws Exception {
        Environment shared = environmentRepository.save(Environment.builder()
                .name("Shared Team")
                .type(EnvironmentType.SHARED)
                .baseCurrency("USD")
                .owner(user)
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(shared)
                .user(user)
                .role(EnvironmentRole.ADMIN)
                .build());

        Map<String, Object> request = new HashMap<>();
        request.put("name", "Shared Team");
        request.put("type", "PERSONAL");
        request.put("baseCurrency", "USD");

        mockMvc.perform(put("/api/v1/environments/{environmentId}", shared.getId())
                        .header("Authorization", "Bearer good-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict());
    }

    @TestConfiguration
    static class TestConfig {
        @Bean
        @Primary
        JwtDecoder jwtDecoder() {
            return token -> {
                if (token == null || token.isBlank()) {
                    throw new BadJwtException("empty");
                }
                if ("good-user".equals(token)) {
                    Map<String, Object> claims = new HashMap<>();
                    claims.put("sub", "test-user-sub");
                    claims.put("preferred_username", "testuser");
                    claims.put("email", "admin@example.com");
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
