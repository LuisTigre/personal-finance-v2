package com.tigtech.persfinance.integration;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

/**
 * Integration tests for the account deletion flow.
 *
 * Business rules under test:
 *  1. Personal-only user → hard-delete: all data + public.users row removed.
 *  2. Member (READ) of a shared workspace → soft-delete: status=DELETED, membership removed, data kept.
 *  3. Admin of a shared workspace → rejected with 409 Conflict.
 */
@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@ActiveProfiles("test")
@DisplayName("Account Deletion Integration Tests")
class AccountDeletionIntegrationTest {

    private MockMvc mockMvc;

    @Autowired private WebApplicationContext context;
    @Autowired private UserRepository userRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private BudgetDefinitionRepository budgetDefinitionRepository;
    @Autowired private CategoryRepository categoryRepository;

    @BeforeEach
    void setup() {
        this.mockMvc = webAppContextSetup(this.context).apply(springSecurity()).build();

        // Tear down in FK-safe order
        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        accountRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();
    }

    // ────────────────────────────────────────────────────────────────────────
    // Test 1 – Hard delete: personal-only user
    // ────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Permanently deletes user record when user has no shared workspaces")
    void shouldPermanentlyDeleteUserWithOnlyPersonalWorkspace() throws Exception {
        // Trigger JIT provisioning (creates user + personal board)
        mockMvc.perform(get("/api/v1/environments")
                        .header("Authorization", "Bearer delete-personal-user"))
                .andExpect(status().isOk());

        assertThat(userRepository.findByAuthId("delete-personal-sub")).isPresent();

        // DELETE /api/me
        mockMvc.perform(delete("/api/me")
                        .header("Authorization", "Bearer delete-personal-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("deleted"))
                .andExpect(jsonPath("$.message").value(
                        "Your account and all associated data have been permanently deleted."));

        // User row must be gone from public.users
        Optional<User> deleted = userRepository.findByAuthId("delete-personal-sub");
        assertThat(deleted).isEmpty();

        // All environments belonging to this user must also be gone
        assertThat(environmentRepository.findAll()).isEmpty();
    }

    // ────────────────────────────────────────────────────────────────────────
    // Test 2 – Soft delete: member (READ) of a shared workspace
    // ────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Soft-deletes user when they are a READ member of a shared workspace")
    void shouldSoftDeleteUserWhoIsReaderInSharedWorkspace() throws Exception {
        // 1. Create the shared-workspace owner separately
        User owner = userRepository.save(User.builder()
                .authId("shared-owner-sub")
                .email("owner@example.com")
                .displayName("Owner")
                .status(UserStatus.ACTIVE)
                .build());

        Environment sharedEnv = environmentRepository.save(Environment.builder()
                .name("Team Workspace")
                .type(EnvironmentType.SHARED)
                .baseCurrency("EUR")
                .owner(owner)
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .user(owner).environment(sharedEnv).role(EnvironmentRole.ADMIN).build());

        // 2. Provision the reader user via JIT
        mockMvc.perform(get("/api/v1/environments")
                        .header("Authorization", "Bearer delete-reader-user"))
                .andExpect(status().isOk());

        User readerUser = userRepository.findByAuthId("delete-reader-sub").orElseThrow();

        // 3. Add reader to the shared workspace
        environmentMemberRepository.save(EnvironmentMember.builder()
                .user(readerUser).environment(sharedEnv).role(EnvironmentRole.READ).build());

        // 4. Delete own account
        mockMvc.perform(delete("/api/me")
                        .header("Authorization", "Bearer delete-reader-user"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("deactivated"))
                .andExpect(jsonPath("$.message").value(
                        "Your account has been deactivated. Your data in shared workspaces is preserved."));

        // User row must still exist but marked DELETED
        User softDeleted = userRepository.findByAuthId("delete-reader-sub").orElseThrow();
        assertThat(softDeleted.getStatus()).isEqualTo(UserStatus.DELETED);

        // Reader's membership in the shared workspace must be removed
        boolean stillMemberOfShared = environmentMemberRepository.findAllByUserId(readerUser.getId())
                .stream()
                .anyMatch(m -> m.getEnvironment().getId().equals(sharedEnv.getId()));
        assertThat(stillMemberOfShared).isFalse();

        // Shared workspace itself must still exist (data preserved for owner)
        assertThat(environmentRepository.findById(sharedEnv.getId())).isPresent();
    }

    // ────────────────────────────────────────────────────────────────────────
    // Test 3 – Blocked: admin of a shared workspace
    // ────────────────────────────────────────────────────────────────────────

    @Test
    @DisplayName("Rejects account deletion with 409 when user is admin of a shared workspace")
    void shouldBlockDeletionForSharedWorkspaceAdmin() throws Exception {
        // 1. Provision admin user via JIT
        mockMvc.perform(get("/api/v1/environments")
                        .header("Authorization", "Bearer shared-admin-user"))
                .andExpect(status().isOk());

        User adminUser = userRepository.findByAuthId("shared-admin-sub").orElseThrow();

        // 2. Create and join a shared workspace as ADMIN
        Environment sharedEnv = environmentRepository.save(Environment.builder()
                .name("Admin's Team")
                .type(EnvironmentType.SHARED)
                .baseCurrency("EUR")
                .owner(adminUser)
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .user(adminUser).environment(sharedEnv).role(EnvironmentRole.ADMIN).build());

        // 3. Attempt to delete account – must be blocked
        mockMvc.perform(delete("/api/me")
                        .header("Authorization", "Bearer shared-admin-user"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        org.hamcrest.Matchers.containsString("admin of one or more shared workspaces")));

        // User record must still be intact
        assertThat(userRepository.findByAuthId("shared-admin-sub")).isPresent();
    }

    // ────────────────────────────────────────────────────────────────────────
    // Shared JWT stub
    // ────────────────────────────────────────────────────────────────────────

    @TestConfiguration
    static class TestConfig {
        @Bean
        @Primary
        JwtDecoder jwtDecoder() {
            return token -> {
                Map<String, Object> claims = new HashMap<>();
                // Defaults
                claims.put("sub", token + "-sub");
                claims.put("email", token + "@example.com");
                claims.put("name", "Test User");

                switch (token) {
                    case "delete-personal-user" -> {
                        claims.put("sub", "delete-personal-sub");
                        claims.put("email", "delete.personal@example.com");
                        claims.put("name", "Delete Personal");
                    }
                    case "delete-reader-user" -> {
                        claims.put("sub", "delete-reader-sub");
                        claims.put("email", "delete.reader@example.com");
                        claims.put("name", "Delete Reader");
                    }
                    case "shared-admin-user" -> {
                        claims.put("sub", "shared-admin-sub");
                        claims.put("email", "shared.admin@example.com");
                        claims.put("name", "Shared Admin");
                    }
                }

                Instant now = Instant.now();
                return new Jwt(token, now, now.plusSeconds(600),
                        Map.of("alg", "RS256"), claims);
            };
        }
    }
}
