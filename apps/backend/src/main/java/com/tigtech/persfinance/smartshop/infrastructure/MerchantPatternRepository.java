package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.MerchantPattern;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MerchantPatternRepository extends JpaRepository<MerchantPattern, UUID> {
    List<MerchantPattern> findAllByStoreIdOrderByPatternAsc(UUID storeId);
}
