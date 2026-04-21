package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.service.OcrService;
import com.tigtech.persfinance.service.ReceiptConfirmService;
import com.tigtech.persfinance.service.ReceiptParserService;
import com.tigtech.persfinance.service.UserService;
import com.tigtech.persfinance.service.dto.OcrResult;
import com.tigtech.persfinance.web.dto.ConfirmReceiptRequest;
import com.tigtech.persfinance.web.dto.ConfirmReceiptResponse;
import com.tigtech.persfinance.web.dto.ReceiptOcrDraftResponse;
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
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping(value = "/api/v1/environments/{environmentId}/receipts", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Receipts", description = "Receipt OCR and processing within an environment")
@SecurityRequirement(name = "bearerAuth")
public class ReceiptController {

    private final OcrService ocrService;
    private final ReceiptParserService receiptParserService;
    private final ReceiptConfirmService receiptConfirmService;
    private final UserService userService;

    @PostMapping(value = "/ocr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Process receipt OCR", description = "Upload a receipt image or PDF to extract items")
    public ReceiptOcrDraftResponse ocrDraft(
            @PathVariable UUID environmentId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt) {
        
        userService.getOrCreateUser(jwt); // Ensure user exists

        try {
            OcrResult ocrResult = ocrService.processUpload(file);
            boolean isComplete = ocrResult.getStatus() == OcrResult.OcrStatus.SUCCESS;
            
            ReceiptOcrDraftResponse response;
            if (isComplete) {
                response = receiptParserService.parse(ocrResult);
            } else {
                response = ReceiptOcrDraftResponse.builder()
                        .ocrText(ocrResult.getFullText())
                        .fullText(ocrResult.getFullText())
                        .items(List.of())
                        .warnings(List.of("OCR Incomplete or Failed: " + ocrResult.getStatus()))
                        .build();
            }
            
            response.setFileType(ocrResult.getFileType());
            response.setPdfPageCount(ocrResult.getTotalPageCount());
            response.setOcrProcessedPages(ocrResult.getProcessedPageCount());
            response.setStatus(ocrResult.getStatus().name());

            if (ocrResult.getPages() != null) {
                response.setPages(ocrResult.getPages().stream()
                        .map(page -> ReceiptOcrDraftResponse.PageOcrResult.builder()
                                .pageIndex(page.getPageIndex())
                                .text(page.getText())
                                .build())
                        .collect(Collectors.toList()));
            }
            
            return response;

        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Error processing file", e);
        }
    }

    @PostMapping("/confirm")
    @Operation(summary = "Confirm receipt items", description = "Creates a transaction with multiple items based on confirmed OCR results")
    public ConfirmReceiptResponse confirm(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ConfirmReceiptRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return receiptConfirmService.confirm(environmentId, user, request);
    }
}
