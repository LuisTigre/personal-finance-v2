package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.service.ReceiptConfirmService;
import com.tigtech.persfinance.service.UserService;
import com.tigtech.persfinance.service.impl.ReceiptAiExtractionService;
import com.tigtech.persfinance.web.dto.ConfirmReceiptRequest;
import com.tigtech.persfinance.web.dto.ConfirmReceiptResponse;
import com.tigtech.persfinance.web.dto.ReceiptAiDraftResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping(value = "/api/v1/environments/{environmentId}/receipts", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Receipts", description = "AI-powered receipt scanning within an environment")
@SecurityRequirement(name = "bearerAuth")
@lombok.extern.slf4j.Slf4j
public class ReceiptController {

    private final ReceiptAiExtractionService receiptAiExtractionService;
    private final ReceiptConfirmService receiptConfirmService;
    private final UserService userService;

    @PostMapping(value = "/scan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Scan receipt with AI", description = "Upload a receipt image or PDF; an AI model extracts items and totals")
    public ReceiptAiDraftResponse scan(
            @PathVariable UUID environmentId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt) {

        userService.getOrCreateUser(jwt); // Ensure user exists

        try {
            return receiptAiExtractionService.extract(environmentId, file);

        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Error processing file", e);
        } catch (Exception e) {
            log.warn("AI receipt scan failed: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI receipt scan failed. Please retry.", e);
        }
    }

    @PostMapping("/confirm")
    @Operation(summary = "Confirm receipt items", description = "Creates a transaction with multiple items based on confirmed AI extraction results")
    public ConfirmReceiptResponse confirm(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ConfirmReceiptRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return receiptConfirmService.confirm(environmentId, user, request);
    }
}
