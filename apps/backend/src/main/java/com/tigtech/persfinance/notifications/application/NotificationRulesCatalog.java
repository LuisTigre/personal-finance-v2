package com.tigtech.persfinance.notifications.application;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tigtech.persfinance.notifications.api.NotificationRulesDocument;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;

@Component
public class NotificationRulesCatalog {

    private final NotificationRulesDocument document;

    public NotificationRulesCatalog(ObjectMapper objectMapper) throws IOException {
        ClassPathResource resource = new ClassPathResource("notification-rules/registry.json");
        try (InputStream input = resource.getInputStream()) {
            document = objectMapper.readValue(input, NotificationRulesDocument.class);
        }
    }

    public NotificationRulesDocument document() {
        return document;
    }

    public int version() {
        return document.version();
    }
}
