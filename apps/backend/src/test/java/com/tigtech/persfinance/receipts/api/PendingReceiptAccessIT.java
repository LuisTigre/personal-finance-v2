package com.tigtech.persfinance.receipts.api;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.receipts.application.PendingReceiptService;
import com.tigtech.persfinance.receipts.domain.PendingReceipt;
import com.tigtech.persfinance.receipts.infrastructure.PendingReceiptRepository;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.web.context.WebApplicationContext;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

/** Only a workspace's members see its pending receipts; only members who may write add, approve or reject them. */
@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@ActiveProfiles("test")
class PendingReceiptAccessIT {

    @Autowired private WebApplicationContext wac;
    @Autowired private UserRepository userRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private PendingReceiptService pendingReceiptService;
    @Autowired private PendingReceiptRepository pendingReceiptRepository;
    @Autowired private DataSource dataSource;

    private MockMvc mvc;
    private UUID env;
    private UUID otherEnv;
    private UUID draft;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        mvc = webAppContextSetup(wac).apply(springSecurity()).build();
        User owner = user("owner");
        User reader = user("reader");
        User stranger = user("stranger");
        env = workspace("Home", owner);
        environmentMemberRepository.save(EnvironmentMember.builder().environment(environmentRepository.findById(env).orElseThrow())
                .user(reader).role(EnvironmentRole.READ).build());
        otherEnv = workspace("Stranger's home", stranger);
        draft = pendingReceiptService.createDraft(env, "receipt.jpg", "Lidl").getId();
    }

    @Test
    void a_stranger_cannot_see_or_change_a_workspace_pending_receipts() throws Exception {
        for (AbstractMockHttpServletRequestBuilder<?> request : List.<AbstractMockHttpServletRequestBuilder<?>>of(
                get("/api/v1/environments/{env}/receipts/pending", env),
                get("/api/v1/environments/{env}/receipts/pending/{id}", env, draft),
                post("/api/v1/environments/{env}/receipts/pending", env).param("imageFilename", "x.jpg"),
                multipart("/api/v1/environments/{env}/receipts/pending/submit", env)
                        .file(new MockMultipartFile("file", "r.jpg", "image/jpeg", new byte[]{1, 2, 3})),
                post("/api/v1/environments/{env}/receipts/pending/{id}/approve", env, draft),
                delete("/api/v1/environments/{env}/receipts/pending/{id}", env, draft))) {
            mvc.perform(request.header("Authorization", "Bearer stranger")).andExpect(status().isForbidden());
        }
        assertThat(pendingReceiptRepository.findById(draft).orElseThrow().getStatus()).isEqualTo("DRAFT");
        assertThat(pendingReceiptService.listAllByEnvironment(env)).hasSize(1);
    }

    @Test
    void a_draft_cannot_be_reached_through_another_workspace() throws Exception {
        for (AbstractMockHttpServletRequestBuilder<?> request : List.<AbstractMockHttpServletRequestBuilder<?>>of(
                get("/api/v1/environments/{env}/receipts/pending/{id}", otherEnv, draft),
                post("/api/v1/environments/{env}/receipts/pending/{id}/approve", otherEnv, draft),
                delete("/api/v1/environments/{env}/receipts/pending/{id}", otherEnv, draft))) {
            mvc.perform(request.header("Authorization", "Bearer stranger")).andExpect(status().isNotFound());
        }
        assertThat(pendingReceiptRepository.findById(draft).orElseThrow().getStatus()).isEqualTo("DRAFT");
    }

    @Test
    void a_reader_sees_drafts_but_cannot_approve_and_the_owner_can() throws Exception {
        mvc.perform(get("/api/v1/environments/{env}/receipts/pending/{id}", env, draft).header("Authorization", "Bearer reader"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/environments/{env}/receipts/pending/{id}/approve", env, draft).header("Authorization", "Bearer reader"))
                .andExpect(status().isForbidden());
        assertThat(pendingReceiptRepository.findById(draft).orElseThrow().getStatus()).isEqualTo("DRAFT");

        mvc.perform(post("/api/v1/environments/{env}/receipts/pending/{id}/approve", env, draft).header("Authorization", "Bearer owner"))
                .andExpect(status().isNoContent());
        assertThat(pendingReceiptRepository.findById(draft).orElseThrow().getStatus()).isEqualTo("APPROVED");
    }

    private UUID workspace(String name, User owner) {
        Environment environment = environmentRepository.save(Environment.builder().name(name).type(EnvironmentType.PERSONAL)
                .baseCurrency("PLN").owner(owner).build());
        environmentMemberRepository.save(EnvironmentMember.builder().environment(environment).user(owner).role(EnvironmentRole.ADMIN).build());
        return environment.getId();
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
