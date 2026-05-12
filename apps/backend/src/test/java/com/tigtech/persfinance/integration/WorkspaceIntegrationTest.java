package com.tigtech.persfinance.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tigtech.persfinance.domain.*;
import com.tigtech.persfinance.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

@SpringBootTest
@ActiveProfiles("test")
public class WorkspaceIntegrationTest {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EnvironmentRepository environmentRepository;

    @Autowired
    private EnvironmentMemberRepository environmentMemberRepository;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private BudgetDefinitionRepository budgetDefinitionRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setup() {
        this.mockMvc = webAppContextSetup(this.context).apply(springSecurity()).build();
        
        // Correct deletion order to satisfy foreign keys
        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        accountRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void shouldCreatePersonalWorkspaceOnFirstRequest() throws Exception {
        mockMvc.perform(get("/api/v1/environments")
                        .header("Authorization", "Bearer new-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name", is("Personal Board")))
                .andExpect(jsonPath("$[0].type", is("PERSONAL")));
    }

    @Test
    void shouldPreventDeletingPersonalWorkspace() throws Exception {
        // Create user and personal workspace
        String content = mockMvc.perform(get("/api/v1/environments")
                        .header("Authorization", "Bearer admin-user"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        String personalId = objectMapper.readTree(content).get(0).get("id").asText();

        // Attempt to delete
        mockMvc.perform(delete("/api/v1/environments/" + personalId)
                        .header("Authorization", "Bearer admin-user"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Cannot delete your only workspace")));
    }

    @Test
    void shouldPreventCreatingMultiplePersonalWorkspaces() throws Exception {
        // Create user and first personal workspace
        mockMvc.perform(get("/api/v1/environments")
                        .header("Authorization", "Bearer admin-user"))
                .andExpect(status().isOk());

        // Attempt to create another PERSONAL workspace
        Map<String, Object> request = Map.of(
                "name", "Second Personal",
                "type", "PERSONAL",
                "baseCurrency", "EUR"
        );

        mockMvc.perform(post("/api/v1/environments")
                        .header("Authorization", "Bearer admin-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("You can only have one personal workspace")));
    }

    @Test
    void shouldRestrictReaderRoleFromModifyingAccounts() throws Exception {
        // 1. Admin creates a SHARED workspace
        Map<String, Object> workspaceRequest = Map.of(
                "name", "Shared Project",
                "type", "SHARED",
                "baseCurrency", "EUR"
        );

        String workspaceContent = mockMvc.perform(post("/api/v1/environments")
                        .header("Authorization", "Bearer admin-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(workspaceRequest)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        String workspaceId = objectMapper.readTree(workspaceContent).get("id").asText();

        // 2. Setup Reader user
        User readerUser = userRepository.save(User.builder()
                .authId("reader-sub")
                .email("reader@example.com")
                .status(UserStatus.ACTIVE)
                .build());

        Environment sharedEnv = environmentRepository.findById(UUID.fromString(workspaceId)).orElseThrow();
        environmentMemberRepository.save(EnvironmentMember.builder()
                .user(readerUser)
                .environment(sharedEnv)
                .role(EnvironmentRole.READ)
                .build());

        // 3. Reader attempts to create an account
        Map<String, Object> accountRequest = Map.of(
                "name", "Reader Card",
                "currency", "EUR",
                "accountType", "CREDIT_CARD",
                "category", "CREDIT_CARDS",
                "initialBalance", 0
        );

        mockMvc.perform(post("/api/v1/environments/" + workspaceId + "/accounts")
                        .header("Authorization", "Bearer reader-user")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(accountRequest)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", containsString("Admin role required")));
    }

    @TestConfiguration
    static class TestConfig {
        @Bean
        @Primary
        JwtDecoder jwtDecoder() {
            return token -> {
                Map<String, Object> claims = new HashMap<>();
                claims.put("sub", token + "-sub");
                claims.put("email", token + "@example.com");
                
                if ("admin-user".equals(token)) {
                    claims.put("sub", "admin-sub");
                    claims.put("email", "admin@example.com");
                } else if ("reader-user".equals(token)) {
                    claims.put("sub", "reader-sub");
                    claims.put("email", "reader@example.com");
                } else if ("new-user".equals(token)) {
                    claims.put("sub", "new-sub");
                    claims.put("email", "new@example.com");
                }
                
                Instant now = Instant.now();
                return new Jwt(token, now, now.plusSeconds(600), Map.of("alg", "RS256"), claims);
            };
        }
    }
}
