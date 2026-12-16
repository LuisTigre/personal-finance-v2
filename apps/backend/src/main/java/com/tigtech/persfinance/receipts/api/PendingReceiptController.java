package com.tigtech.persfinance.receipts.api;

import com.tigtech.persfinance.identity.application.EnvironmentAccess;
import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.receipts.domain.PendingReceipt;
import com.tigtech.persfinance.receipts.application.PendingReceiptService;
import com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectStorage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/receipts/pending")
@Tag(name = "Pending Receipts", description = "Draft receipt queue for deferred processing")
@SecurityRequirement(name = "bearerAuth")
@RequiredArgsConstructor
public class PendingReceiptController {
    private final PendingReceiptService service;
    private final ReceiptObjectStorage receiptObjectStorage;
    private final UserService userService;
    private final EnvironmentAccess environmentAccess;

    @GetMapping
    @Operation(summary = "List pending receipts for environment")
    public ResponseEntity<List<PendingReceipt>> listPendingReceipts(
        @PathVariable UUID environmentId,
        @AuthenticationPrincipal Jwt jwt
    ) {
        environmentAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));
        List<PendingReceipt> drafts = service.listAllByEnvironment(environmentId);
        return ResponseEntity.ok(drafts);
    }

    @PostMapping
    @Operation(summary = "Create draft pending receipt")
    public ResponseEntity<PendingReceipt> createDraft(
        @PathVariable UUID environmentId,
        @RequestParam String imageFilename,
        @RequestParam(required = false) String retailer,
        @AuthenticationPrincipal Jwt jwt
    ) {
        environmentAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        PendingReceipt draft = service.createDraft(environmentId, imageFilename, retailer);
        return ResponseEntity.ok(draft);
    }

    @PostMapping("/submit")
    @Operation(summary = "Upload and submit receipt for processing")
    public ResponseEntity<PendingReceipt> submitReceipt(
        @PathVariable UUID environmentId,
        @RequestParam("file") MultipartFile file,
        @RequestParam(required = false) String taxonomyJson,
        @AuthenticationPrincipal Jwt jwt
    ) throws Exception {
        environmentAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        String filename = receiptObjectStorage.store(environmentId, file);
        PendingReceipt receipt = service.submitReceipt(environmentId, filename, taxonomyJson);
        return ResponseEntity.ok(receipt);
    }

    @GetMapping("/{draftId}")
    @Operation(summary = "Get single pending receipt")
    public ResponseEntity<PendingReceipt> getDraft(
        @PathVariable UUID environmentId,
        @PathVariable UUID draftId,
        @AuthenticationPrincipal Jwt jwt
    ) {
        environmentAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));
        return ResponseEntity.ok(draftIn(environmentId, draftId));
    }

    @PostMapping("/{draftId}/approve")
    @Operation(summary = "Approve pending receipt")
    public ResponseEntity<Void> approveDraft(
        @PathVariable UUID environmentId,
        @PathVariable UUID draftId,
        @AuthenticationPrincipal Jwt jwt
    ) {
        environmentAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        service.approveDraft(draftIn(environmentId, draftId).getId());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{draftId}")
    @Operation(summary = "Reject pending receipt")
    public ResponseEntity<Void> rejectDraft(
        @PathVariable UUID environmentId,
        @PathVariable UUID draftId,
        @AuthenticationPrincipal Jwt jwt
    ) {
        environmentAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        service.rejectDraft(draftIn(environmentId, draftId).getId());
        return ResponseEntity.noContent().build();
    }

    /** The draft, only if it belongs to this workspace; another workspace's draft reads as not found. */
    private PendingReceipt draftIn(UUID environmentId, UUID draftId) {
        PendingReceipt draft;
        try {
            draft = service.getDraft(draftId);
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Draft not found");
        }
        if (draft == null || !environmentId.equals(draft.getEnvironmentId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Draft not found");
        }
        return draft;
    }
}
