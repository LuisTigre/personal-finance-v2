package com.tigtech.persfinance.notifications.api;

import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.notifications.application.NotificationRulesCatalog;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/notification-rules")
@RequiredArgsConstructor
@Tag(name = "Notification rules", description = "Versioned per-bank extraction registry")
@SecurityRequirement(name = "bearerAuth")
public class NotificationRulesController {

    private final NotificationRulesCatalog catalog;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "Download the extraction registry")
    public ResponseEntity<NotificationRulesDocument> rules(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "If-None-Match", required = false) String ifNoneMatch) {
        userService.getOrCreateUser(jwt);
        String etag = etag();
        if (sameVersion(ifNoneMatch)) {
            return ResponseEntity.status(304).eTag(etag).build();
        }
        return ResponseEntity.ok().eTag(etag).body(catalog.document());
    }

    @GetMapping("/version")
    @Operation(summary = "Read the extraction registry version")
    public Map<String, Integer> version(@AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return Map.of("version", catalog.version());
    }

    private String etag() {
        return "\"" + catalog.version() + "\"";
    }

    private boolean sameVersion(String ifNoneMatch) {
        if (ifNoneMatch == null || ifNoneMatch.isBlank()) {
            return false;
        }
        String token = ifNoneMatch.trim();
        if (token.startsWith("W/")) {
            token = token.substring(2).trim();
        }
        token = token.replace("\"", "");
        return token.equals(Integer.toString(catalog.version()));
    }
}
