package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.CatalogItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CatalogItemRepository extends JpaRepository<CatalogItem, UUID> {
    Optional<CatalogItem> findByBrandAndPackageSize(String brand, String packageSize);

    java.util.List<CatalogItem> findAllByCanonicalProduct_IdIn(java.util.Collection<UUID> productIds);
}
