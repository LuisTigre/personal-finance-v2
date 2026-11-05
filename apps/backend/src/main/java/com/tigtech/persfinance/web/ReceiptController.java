package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.service.ReceiptConfirmService;
import com.tigtech.persfinance.service.ReceiptDuplicateService;
import com.tigtech.persfinance.service.ReceiptHistoryService;
import com.tigtech.persfinance.service.UserService;
import com.tigtech.persfinance.storage.ReceiptBytes;
import com.tigtech.persfinance.storage.ReceiptNotFoundException;
import com.tigtech.persfinance.storage.ReceiptObjectKeys;
import com.tigtech.persfinance.storage.ReceiptObjectStorage;
import com.tigtech.persfinance.service.impl.ReceiptAiExtractionService;
import com.tigtech.persfinance.web.dto.ConfirmReceiptRequest;
import com.tigtech.persfinance.web.dto.ConfirmReceiptResponse;
import com.tigtech.persfinance.web.dto.ReceiptAiDraftResponse;
import com.tigtech.persfinance.web.dto.ReceiptDuplicateCheckRequest;
import com.tigtech.persfinance.web.dto.ReceiptDuplicateCheckResponse;
import com.tigtech.persfinance.web.dto.ReceiptHistoryItemResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;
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
    private final ReceiptDuplicateService receiptDuplicateService;
    private final ReceiptHistoryService receiptHistoryService;
    private final ReceiptObjectStorage receiptObjectStorage;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final UserService userService;

    @PostMapping(value = "/scan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Scan receipt with AI", description = "Upload a receipt image or PDF; an AI model extracts items and totals")
    public ReceiptAiDraftResponse scan(
            @PathVariable UUID environmentId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt) {

        log.info("Received scan request: filename={}, size={}, content_type={}", 
            file.getOriginalFilename(), file.getSize(), file.getContentType());
            
        userService.getOrCreateUser(jwt); // Ensure user exists

        try {
            return receiptAiExtractionService.extract(environmentId, file);

        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Error processing file", e);
        } catch (Exception e) {
            String rootCauseMessage = e.getMessage();
            Throwable cause = e.getCause();
            while (cause != null) {
                if (cause.getMessage() != null && !cause.getMessage().isBlank()) {
                    rootCauseMessage = cause.getMessage();
                }
                cause = cause.getCause();
            }

            log.warn("AI receipt scan failed: {}", rootCauseMessage);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "AI receipt scan failed: " + rootCauseMessage,
                    e
            );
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

    @PostMapping("/duplicate-check")
    @Operation(summary = "Check potential duplicate receipt", description = "Checks existing transactions for possible duplicates using merchant and receipt date/time")
    public ReceiptDuplicateCheckResponse checkDuplicate(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ReceiptDuplicateCheckRequest request) {
        userService.getOrCreateUser(jwt);
        return receiptDuplicateService.findPossibleDuplicates(environmentId, request);
    }

    @GetMapping(value = "/files/{fileName}", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    @Operation(summary = "View a receipt file", description = "Streams a private receipt from storage for a member of the environment")
    public ResponseEntity<byte[]> receiptFile(
            @PathVariable UUID environmentId,
            @PathVariable String fileName,
            @AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        User user = userService.getOrCreateUser(jwt);
        environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
        try {
            ReceiptObjectKeys.requireFileName(fileName);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
        try {
            ReceiptBytes stored = receiptObjectStorage.open(environmentId, fileName);
            MediaType mediaType = MediaType.APPLICATION_OCTET_STREAM;
            try {
                mediaType = MediaType.parseMediaType(stored.contentType());
            } catch (Exception ignored) {
                mediaType = MediaType.APPLICATION_OCTET_STREAM;
            }
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .cacheControl(CacheControl.noStore())
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + stored.fileName() + "\"")
                    .body(stored.bytes());
        } catch (ReceiptNotFoundException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, ex.getMessage());
        }
    }

    @GetMapping("/history")
    @Operation(summary = "List recent receipt uploads", description = "Returns receipt upload history for the environment, retained for 30 days")
    public List<ReceiptHistoryItemResponse> history(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return receiptHistoryService.listHistory(environmentId);
    }

    @GetMapping(value = "/history/{receiptId}/file", produces = MediaType.APPLICATION_OCTET_STREAM_VALUE)
    @Operation(summary = "Download receipt file", description = "Returns uploaded receipt file for preview/download from recent history")
    public ResponseEntity<byte[]> historyFile(
            @PathVariable UUID environmentId,
            @PathVariable Integer receiptId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return receiptHistoryService.getReceiptFile(environmentId, receiptId);
    }

    @PostMapping("/history/{receiptId}/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Retry failed receipt", description = "Requeues a receipt that failed processing so the worker can reprocess it")
    public void retryHistory(
            @PathVariable UUID environmentId,
            @PathVariable Integer receiptId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        receiptHistoryService.retryReceipt(environmentId, receiptId);
    }

    @DeleteMapping("/history/{receiptId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a receipt from history", description = "Removes the receipt record and its uploaded file from storage")
    public void deleteHistory(
            @PathVariable UUID environmentId,
            @PathVariable Integer receiptId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        receiptHistoryService.deleteReceipt(environmentId, receiptId);
    }
}
