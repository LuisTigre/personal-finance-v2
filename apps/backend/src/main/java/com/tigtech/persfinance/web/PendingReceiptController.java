package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.PendingReceipt;
import com.tigtech.persfinance.service.PendingReceiptService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/receipts/pending")
@Tag(name = "Pending Receipts", description = "Draft receipt queue for deferred processing")
@SecurityRequirement(name = "bearerAuth")
public class PendingReceiptController {
    private final PendingReceiptService service;

    public PendingReceiptController(PendingReceiptService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List pending receipts for environment")
    public ResponseEntity<List<PendingReceipt>> listPendingReceipts(
        @PathVariable UUID environmentId
    ) {
        List<PendingReceipt> drafts = service.listAllByEnvironment(environmentId);
        return ResponseEntity.ok(drafts);
    }

    @PostMapping
    @Operation(summary = "Create draft pending receipt")
    public ResponseEntity<PendingReceipt> createDraft(
        @PathVariable UUID environmentId,
        @RequestParam String imageFilename,
        @RequestParam(required = false) String retailer
    ) {
        PendingReceipt draft = service.createDraft(environmentId, imageFilename, retailer);
        return ResponseEntity.ok(draft);
    }

    @GetMapping("/{draftId}")
    @Operation(summary = "Get single pending receipt")
    public ResponseEntity<PendingReceipt> getDraft(
        @PathVariable UUID environmentId,
        @PathVariable UUID draftId
    ) {
        PendingReceipt draft = service.getDraft(draftId);
        return ResponseEntity.ok(draft);
    }

    @PostMapping("/{draftId}/approve")
    @Operation(summary = "Approve pending receipt")
    public ResponseEntity<Void> approveDraft(
        @PathVariable UUID environmentId,
        @PathVariable UUID draftId
    ) {
        service.approveDraft(draftId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{draftId}")
    @Operation(summary = "Reject pending receipt")
    public ResponseEntity<Void> rejectDraft(
        @PathVariable UUID environmentId,
        @PathVariable UUID draftId
    ) {
        service.rejectDraft(draftId);
        return ResponseEntity.noContent().build();
    }
}
