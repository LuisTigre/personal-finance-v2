package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.CatalogReportResponse;
import com.tigtech.persfinance.catalog.api.CreateCatalogReportRequest;
import com.tigtech.persfinance.catalog.domain.CatalogReport;
import com.tigtech.persfinance.catalog.domain.CatalogReportStatus;
import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import com.tigtech.persfinance.catalog.infrastructure.CatalogReportRepository;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.shared.domain.LogoUrls;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Users report a wrong logo or name on a verified bank or store; admins close the reports.
 * One user keeps at most one open report per entry: reporting again updates it.
 */
@Service
@RequiredArgsConstructor
public class CatalogReportService {

    private static final int COMMENT_MAX = 500;
    private static final int RAW_MAX = 255;

    private final CatalogReportRepository reportRepository;
    private final StoreRepository storeRepository;
    private final BankRepository bankRepository;
    private final PlatformAdmins platformAdmins;

    @Transactional
    public CatalogReportResponse report(User user, CreateCatalogReportRequest request) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to report a problem");
        }
        if (request == null || request.getTargetType() == null || request.getTargetId() == null || request.getReason() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Say what is wrong and with which bank or store");
        }
        requireTarget(request.getTargetType(), request.getTargetId());
        CatalogReport report = reportRepository
                .findFirstByTargetTypeAndTargetIdAndReportedByAndStatus(
                        request.getTargetType(), request.getTargetId(), user.getId(), CatalogReportStatus.OPEN)
                .orElseGet(() -> CatalogReport.builder()
                        .targetType(request.getTargetType())
                        .targetId(request.getTargetId())
                        .reportedBy(user.getId())
                        .build());
        report.setReason(request.getReason());
        report.setComment(clip(request.getComment(), COMMENT_MAX));
        report.setSuggestedLogoUrl(logoUrl(request.getSuggestedLogoUrl()));
        report.setMerchantRaw(clip(request.getMerchantRaw(), RAW_MAX));
        report.setCreatedAt(Instant.now());
        return toResponse(reportRepository.save(report));
    }

    /** Admins only. Closes the report and every other open report on the same entry. */
    @Transactional
    public List<CatalogReportResponse> close(UUID reportId, CatalogReportStatus status, User admin) {
        platformAdmins.requireAdmin(admin);
        if (status != CatalogReportStatus.RESOLVED && status != CatalogReportStatus.REJECTED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be RESOLVED or REJECTED");
        }
        CatalogReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        List<CatalogReport> open = reportRepository.findAllByTargetTypeAndTargetIdAndStatus(
                report.getTargetType(), report.getTargetId(), CatalogReportStatus.OPEN);
        if (report.getStatus() == CatalogReportStatus.OPEN && open.stream().noneMatch(r -> r.getId().equals(report.getId()))) {
            open = new java.util.ArrayList<>(open);
            open.add(report);
        }
        Instant now = Instant.now();
        for (CatalogReport each : open) {
            each.setStatus(status);
            each.setResolvedBy(admin.getId());
            each.setResolvedAt(now);
        }
        return reportRepository.saveAll(open).stream().map(CatalogReportService::toResponse).toList();
    }

    private void requireTarget(CatalogTargetType type, UUID id) {
        boolean exists = type == CatalogTargetType.STORE ? storeRepository.existsById(id) : bankRepository.existsById(id);
        if (!exists) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, type == CatalogTargetType.STORE ? "Store not found" : "Bank not found");
        }
    }

    private static String logoUrl(String raw) {
        try {
            return LogoUrls.normalize(raw);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
    }

    private static String clip(String value, int max) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }

    static CatalogReportResponse toResponse(CatalogReport report) {
        return CatalogReportResponse.builder()
                .id(report.getId())
                .targetType(report.getTargetType())
                .targetId(report.getTargetId())
                .reason(report.getReason())
                .comment(report.getComment())
                .suggestedLogoUrl(report.getSuggestedLogoUrl())
                .merchantRaw(report.getMerchantRaw())
                .status(report.getStatus())
                .createdAt(report.getCreatedAt())
                .build();
    }
}
