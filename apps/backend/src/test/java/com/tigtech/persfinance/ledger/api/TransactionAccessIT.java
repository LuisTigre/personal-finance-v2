package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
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

/** Only a workspace's members see its transactions, and only members who may write change them. */
@SpringBootTest(properties = "spring.main.allow-bean-definition-overriding=true")
@ActiveProfiles("test")
class TransactionAccessIT {

    @Autowired private WebApplicationContext wac;
    @Autowired private UserRepository userRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private DataSource dataSource;

    private MockMvc mvc;
    private UUID env;
    private UUID tx;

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
        Account account = accountRepository.save(Account.builder().name("Card").currency("PLN").balance(new BigDecimal("100.00"))
                .accountType(AccountType.CHECKING).category(AccountCategory.DEPOSITORY).environment(environment).build());
        tx = transactionRepository.save(Transaction.builder().environment(environment).createdBy(owner).account(account)
                .type(TransactionType.EXPENSE).status(TransactionStatus.POSTED).amount(new BigDecimal("12.50")).currency("PLN")
                .transactionDate(Instant.now()).description("Lidl").merchant("Lidl").build()).getId();
    }

    @Test
    void a_stranger_cannot_read_or_change_a_workspace_transactions() throws Exception {
        for (MockHttpServletRequestBuilder request : List.of(
                get("/api/v1/environments/{env}/transactions/{tx}", env, tx),
                get("/api/v1/environments/{env}/transactions", env),
                get("/api/v1/environments/{env}/transactions/history", env).param("merchant", "Lidl"),
                get("/api/v1/environments/{env}/transactions/{tx}/similar", env, tx),
                delete("/api/v1/environments/{env}/transactions/{tx}", env, tx),
                put("/api/v1/environments/{env}/transactions/{tx}/items", env, tx)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"items\":[{\"name\":\"X\",\"amount\":12.50}]}"),
                delete("/api/v1/environments/{env}/transactions/{tx}/items", env, tx))) {
            mvc.perform(request.header("Authorization", "Bearer stranger")).andExpect(status().isForbidden());
        }
        assertThat(transactionRepository.findById(tx).orElseThrow().getStatus()).isEqualTo(TransactionStatus.POSTED);
        assertThat(transactionRepository.findAllByParentId(tx)).isEmpty();
    }

    @Test
    void a_reader_sees_details_but_cannot_delete() throws Exception {
        mvc.perform(get("/api/v1/environments/{env}/transactions/{tx}", env, tx).header("Authorization", "Bearer reader"))
                .andExpect(status().isOk());
        mvc.perform(delete("/api/v1/environments/{env}/transactions/{tx}", env, tx).header("Authorization", "Bearer reader"))
                .andExpect(status().isForbidden());
        assertThat(transactionRepository.findById(tx).orElseThrow().getStatus()).isEqualTo(TransactionStatus.POSTED);
    }

    @Test
    void the_owner_still_sees_details() throws Exception {
        mvc.perform(get("/api/v1/environments/{env}/transactions/{tx}", env, tx).header("Authorization", "Bearer owner"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/environments/{env}/transactions", env).header("Authorization", "Bearer owner"))
                .andExpect(status().isOk());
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
