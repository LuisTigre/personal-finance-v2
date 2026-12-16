package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.ProductAlias;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ProductAliasRepository extends JpaRepository<ProductAlias, UUID> {
    Optional<ProductAlias> findByStore_IdAndRawReceiptText(UUID storeId, String rawReceiptText);

    java.util.List<ProductAlias> findAllByCatalogItem_IdIn(java.util.Collection<UUID> catalogItemIds);
}
