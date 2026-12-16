package com.tigtech.persfinance.planning.api;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.support.TestDatabase;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.context.WebApplicationContext;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

/** Only a workspace's members see its budgets and dashboards, and only members who may write change budgets. */
@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@ActiveProfiles("test")
class BudgetDashboardAccessIT {

    @Autowired private WebApplicationContext wac;
    @Autowired private UserRepository userRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private BudgetDefinitionRepository budgetDefinitionRepository;
    @Autowired private DataSource dataSource;

    private MockMvc mvc;
    private UUID env;
    private UUID category;
    private UUID budget;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        mvc = webAppContextSetup(wac).apply(springSecurity()).build();
        User owner = user("owner");
        User reader = user("reader");
        user("stranger");
        Environment environment = environmentRepository.save(Environment.builder().name("Home").type(EnvironmentType.PERSONAL)
                .baseCurrency("PLN").owner(owner).build());
        env = environment.getId();
        environmentMemberRepository.save(EnvironmentMember.builder().environment(environment).user(owner).role(EnvironmentRole.ADMIN).build());
        environmentMemberRepository.save(EnvironmentMember.builder().environment(environment).user(reader).role(EnvironmentRole.READ).build());
        Category groceries = categoryRepository.save(Category.builder().name("Groceries").type(TransactionType.EXPENSE)
                .environment(environment).active(true).build());
        category = groceries.getId();
        budget = budgetDefinitionRepository.save(BudgetDefinition.builder().environment(environment).name("Food")
                .category(groceries).periodType(BudgetPeriodType.MONTHLY).limitAmount(new BigDecimal("800.00")).build()).getId();
    }

    @Test
    void a_stranger_cannot_read_or_change_budgets_or_dashboards() throws Exception {
        for (MockHttpServletRequestBuilder request : List.of(
                get("/api/v1/environments/{env}/budgets/definitions", env),
                get("/api/v1/environments/{env}/budgets/summary", env),
                post("/api/v1/environments/{env}/budgets/definitions", env).contentType(MediaType.APPLICATION_JSON).content(newBudget()),
                patch("/api/v1/environments/{env}/budgets/definitions/{id}", env, budget).contentType(MediaType.APPLICATION_JSON).content("{\"limitAmount\":1}"),
                delete("/api/v1/environments/{env}/budgets/definitions/{id}", env, budget),
                get("/api/v1/environments/{env}/dashboards/overview", env),
                get("/api/v1/environments/{env}/dashboards/budgets", env),
                get("/api/v1/environments/{env}/dashboards/analytics", env))) {
            mvc.perform(request.header("Authorization", "Bearer stranger")).andExpect(status().isForbidden());
        }
        BudgetDefinition kept = budgetDefinitionRepository.findById(budget).orElseThrow();
        assertThat(kept.isActive()).isTrue();
        assertThat(kept.getLimitAmount()).isEqualByComparingTo("800.00");
        // Signing in seeds the stranger's own workspace; this one must still hold only its budget.
        assertThat(budgetDefinitionRepository.findAll()).filteredOn(b -> b.getEnvironment().getId().equals(env)).hasSize(1);
    }

    @Test
    void a_reader_sees_budgets_and_dashboards_but_cannot_change_budgets() throws Exception {
        for (String url : List.of("/budgets/definitions", "/budgets/summary", "/dashboards/overview", "/dashboards/budgets", "/dashboards/analytics")) {
            mvc.perform(get("/api/v1/environments/{env}" + url, env).header("Authorization", "Bearer reader")).andExpect(status().isOk());
        }
        mvc.perform(delete("/api/v1/environments/{env}/budgets/definitions/{id}", env, budget).header("Authorization", "Bearer reader"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/environments/{env}/budgets/definitions", env).header("Authorization", "Bearer reader")
                        .contentType(MediaType.APPLICATION_JSON).content(newBudget()))
                .andExpect(status().isForbidden());
        assertThat(budgetDefinitionRepository.findById(budget).orElseThrow().isActive()).isTrue();
    }

    @Test
    void the_owner_still_manages_budgets() throws Exception {
        mvc.perform(post("/api/v1/environments/{env}/budgets/definitions", env).header("Authorization", "Bearer owner")
                        .contentType(MediaType.APPLICATION_JSON).content(newBudget()))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/v1/environments/{env}/dashboards/overview", env).header("Authorization", "Bearer owner"))
                .andExpect(status().isOk());
    }

    private String newBudget() {
        return "{\"name\":\"Groceries\",\"categoryId\":\"" + category + "\",\"currency\":\"PLN\",\"periodType\":\"MONTHLY\",\"limitAmount\":500}";
    }

    private User user(String sub) {
        return userRepository.save(User.builder().displayName(sub).email(sub + "@example.com").authId(sub)
                .status(UserStatus.ACTIVE).build());
    }

    @TestConfiguration
    static class TestConfig {
        /** The bearer token is the user's subject. */
        @Bean
        @Primary
        JwtDecoder jwtDecoder() {
            return token -> {
                if (token == null || token.isBlank()) throw new BadJwtException("empty");
                Instant now = Instant.now();
                return new Jwt(token, now, now.plusSeconds(600), Map.of("alg", "RS256"),
                        Map.of("sub", token, "email", token + "@example.com", "preferred_username", token));
            };
        }
    }
}
