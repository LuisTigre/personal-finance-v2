package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.StoreAlias;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StoreAliasRepository extends JpaRepository<StoreAlias, UUID> {
    Optional<StoreAlias> findFirstByRawNameIgnoreCase(String rawName);

    java.util.List<StoreAlias> findAllByStoreIdOrderByRawNameAsc(java.util.UUID storeId);
}
