package com.tigtech.persfinance.security;
import com.tigtech.persfinance.identity.domain.User;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

@SpringBootTest
@ActiveProfiles("test")
class AuthFlowIT {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext wac;

    @BeforeEach
    void setup() {
        this.mockMvc = webAppContextSetup(this.wac).apply(springSecurity()).build();
    }

    @Test
    void register_issuesTokenThatCanCallMe() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"new.user@example.com","password":"password123","fullName":"New User"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.email").value("new.user@example.com"))
                .andReturn();

        String body = result.getResponse().getContentAsString();
        String token = body.replaceAll("(?s).*\"token\"\\s*:\\s*\"([^\"]+)\".*", "$1");

        mockMvc.perform(get("/api/me")
                        .header("Authorization", "Bearer " + token)
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("new.user@example.com"));
    }

    @Test
    void login_rejectsWrongPassword() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"login.user@example.com","password":"password123","fullName":"Login User"}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"login.user@example.com","password":"wrong-password"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid login credentials"));
    }

    @Test
    void login_returnsAccessAndRefresh_andRefreshRotates() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"refresh.user@example.com","password":"password123","fullName":"Refresh User"}
                                """))
                .andExpect(status().isOk());

        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"refresh.user@example.com","password":"password123"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.email").value("refresh.user@example.com"))
                .andReturn();

        String access = jsonField(login.getResponse().getContentAsString(), "token");
        String refresh = jsonField(login.getResponse().getContentAsString(), "refreshToken");
        long lifetimeSeconds = jwtClaim(access, "exp") - jwtClaim(access, "iat");
        org.junit.jupiter.api.Assertions.assertTrue(lifetimeSeconds >= 29 * 60 && lifetimeSeconds <= 31 * 60);

        MvcResult rotated = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refresh + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        String nextAccess = jsonField(rotated.getResponse().getContentAsString(), "token");
        String nextRefresh = jsonField(rotated.getResponse().getContentAsString(), "refreshToken");
        org.junit.jupiter.api.Assertions.assertNotEquals(refresh, nextRefresh);

        mockMvc.perform(get("/api/me")
                        .header("Authorization", "Bearer " + nextAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("refresh.user@example.com"));

        mockMvc.perform(post("/api/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + nextRefresh + "\"}"))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + nextRefresh + "\"}"))
                .andExpect(status().isUnauthorized());

        MvcResult secondLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"refresh.user@example.com","password":"password123"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String familyRefresh = jsonField(secondLogin.getResponse().getContentAsString(), "refreshToken");
        MvcResult familyRotation = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + familyRefresh + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String replacement = jsonField(familyRotation.getResponse().getContentAsString(), "refreshToken");

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + familyRefresh + "\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + replacement + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    private static String jsonField(String body, String field) {
        return body.replaceAll("(?s).*\\\"" + field + "\\\"\\s*:\\s*\\\"([^\\\"]+)\\\".*", "$1");
    }

    private static long jwtClaim(String jwt, String claim) {
        String payload = new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[1]), StandardCharsets.UTF_8);
        return Long.parseLong(payload.replaceAll("(?s).*\"" + claim + "\"\\s*:\\s*(\\d+).*", "$1"));
    }
}
