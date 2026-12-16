package com.tigtech.persfinance.catalog.infrastructure;

import com.tigtech.persfinance.catalog.domain.CatalogReport;
import com.tigtech.persfinance.catalog.domain.CatalogReportStatus;
import com.tigtech.persfinance.catalog.domain.CatalogTargetType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CatalogReportRepository extends JpaRepository<CatalogReport, UUID> {

    List<CatalogReport> findAllByStatusOrderByCreatedAtDesc(CatalogReportStatus status);

    List<CatalogReport> findAllByTargetTypeAndTargetIdAndStatus(CatalogTargetType targetType, UUID targetId, CatalogReportStatus status);

    Optional<CatalogReport> findFirstByTargetTypeAndTargetIdAndReportedByAndStatus(
            CatalogTargetType targetType, UUID targetId, UUID reportedBy, CatalogReportStatus status);
}
