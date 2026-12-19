package com.tigtech.persfinance.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup;

/**
 * Browser calls from the Vercel frontend and from https://zloty.win must be allowed
 * when those origins are listed in CORS_ORIGINS.
 */
@SpringBootTest(properties = "CORS_ORIGINS=https://personal-finance-v2-eosin.vercel.app,https://zloty.win")
@ActiveProfiles("test")
class CorsOriginsIT {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext wac;

    @BeforeEach
    void setup() {
        this.mockMvc = webAppContextSetup(this.wac).apply(springSecurity()).build();
    }

    @Test
    void preflightAllowsTheCustomDomain() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                        .header("Origin", "https://zloty.win")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://zloty.win"));
    }

    @Test
    void preflightAllowsTheVercelFrontend() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                        .header("Origin", "https://personal-finance-v2-eosin.vercel.app")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin",
                        "https://personal-finance-v2-eosin.vercel.app"));
    }

    @Test
    void preflightRejectsAnUnknownOrigin() throws Exception {
        mockMvc.perform(options("/api/auth/login")
                        .header("Origin", "https://evil.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }
}
