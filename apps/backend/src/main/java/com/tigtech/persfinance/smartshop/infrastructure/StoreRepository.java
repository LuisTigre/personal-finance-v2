package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StoreRepository extends JpaRepository<Store, UUID> {
    Optional<Store> findByExternalId(String externalId);

    Optional<Store> findFirstByFullNameIgnoreCase(String fullName);

    java.util.List<Store> findTop50ByFullNameContainingIgnoreCaseOrderByFullNameAsc(String text);
}
