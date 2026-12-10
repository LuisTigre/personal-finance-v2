package com.tigtech.persfinance.receipts;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.tigtech.persfinance.receipts.api.ReceiptHistoryService;
import com.tigtech.persfinance.receipts.api.ReceiptHistoryItemResponse;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReceiptHistoryServiceImpl implements ReceiptHistoryService {

    private final RestTemplate restTemplate;

    @Value("${app.receipts.ai.base-url:http://localhost:8000}")
    private String aiBaseUrl;

    @Override
    public List<ReceiptHistoryItemResponse> listHistory(UUID environmentId) {
        URI uri = UriComponentsBuilder.fromUriString(aiBaseUrl)
                .path("/receipts")
                .queryParam("environment_id", environmentId)
                .build()
                .toUri();

        ResponseEntity<PythonReceiptStatusResponse[]> response = restTemplate.exchange(
                uri,
                HttpMethod.GET,
                null,
                PythonReceiptStatusResponse[].class
        );

        PythonReceiptStatusResponse[] body = response.getBody();
        if (body == null) {
            return List.of();
        }

        return Arrays.stream(body)
                .map(item -> ReceiptHistoryItemResponse.builder()
                        .id(item.getId())
                        .imageFilename(item.getImageFilename())
                        .status(item.getStatus())
                        .retailer(item.getRetailer())
                        .receiptDate(item.getReceiptDate())
                        .totalPaid(item.getTotalPaid())
                        .createdAt(item.getCreatedAt())
                        .build())
                .toList();
    }

    @Override
    public ResponseEntity<byte[]> getReceiptFile(UUID environmentId, Integer receiptId) {
        URI uri = UriComponentsBuilder.fromUriString(aiBaseUrl)
                .path("/receipts/{receiptId}/file")
                .queryParam("environment_id", environmentId)
                .buildAndExpand(receiptId)
                .toUri();

        try {
            ResponseEntity<byte[]> response = restTemplate.exchange(
                    uri,
                    HttpMethod.GET,
                    null,
                    byte[].class
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(response.getHeaders().getContentType() != null
                    ? response.getHeaders().getContentType()
                    : MediaType.APPLICATION_OCTET_STREAM);

            String disposition = response.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION);
            if (disposition != null) {
                headers.add(HttpHeaders.CONTENT_DISPOSITION, disposition);
            }

            return new ResponseEntity<>(response.getBody(), headers, HttpStatus.OK);
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Receipt file not found", ex);
        }
    }

    @Override
    public void retryReceipt(UUID environmentId, Integer receiptId) {
        URI uri = UriComponentsBuilder.fromUriString(aiBaseUrl)
                .path("/receipts/{receiptId}/retry")
                .queryParam("environment_id", environmentId)
                .buildAndExpand(receiptId)
                .toUri();

        try {
            restTemplate.exchange(uri, HttpMethod.POST, null, Void.class);
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Receipt not found", ex);
        } catch (HttpClientErrorException.Conflict ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Receipt cannot be retried in its current state", ex);
        }
    }

    @Override
    public void deleteReceipt(UUID environmentId, Integer receiptId) {
        URI uri = UriComponentsBuilder.fromUriString(aiBaseUrl)
                .path("/receipts/{receiptId}")
                .queryParam("environment_id", environmentId)
                .buildAndExpand(receiptId)
                .toUri();

        try {
            restTemplate.exchange(uri, HttpMethod.DELETE, null, Void.class);
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Receipt not found", ex);
        }
    }

    @Data
    private static class PythonReceiptStatusResponse {
        private Integer id;
        @JsonProperty("image_filename")
        private String imageFilename;
        private String status;
        private String retailer;
        @JsonProperty("receipt_date")
        private String receiptDate;
        @JsonProperty("total_paid")
        private Double totalPaid;
        @JsonProperty("created_at")
        private String createdAt;
    }
}
