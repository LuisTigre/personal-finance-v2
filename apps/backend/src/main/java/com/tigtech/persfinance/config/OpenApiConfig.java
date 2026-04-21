package com.tigtech.persfinance.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.OAuthFlow;
import io.swagger.v3.oas.models.security.OAuthFlows;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Value("${KEYCLOAK_BASE_URL:http://localhost:8080}")
    private String keycloakBaseUrl;

    @Value("${KEYCLOAK_REALM:Persfin}")
    private String realm;

    @Bean
    public OpenAPI customOpenAPI() {
        String authUrl = String.format("%s/realms/%s/protocol/openid-connect/auth", keycloakBaseUrl, realm);
        String tokenUrl = String.format("%s/realms/%s/protocol/openid-connect/token", keycloakBaseUrl, realm);

        return new OpenAPI()
                .info(new Info()
                        .title("Personal Finance API")
                        .version("v1")
                        .description("API for managing personal finances with multi-environment support."))
                .components(new Components()
                        .addSecuritySchemes("bearerAuth", new SecurityScheme()
                                .type(SecurityScheme.Type.OAUTH2)
                                .description("Authentication via Keycloak OIDC")
                                .flows(new OAuthFlows()
                                        .authorizationCode(new OAuthFlow()
                                                .authorizationUrl(authUrl)
                                                .tokenUrl(tokenUrl)))))
                .addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
    }
}
