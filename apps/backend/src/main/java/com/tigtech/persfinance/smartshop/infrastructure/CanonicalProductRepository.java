package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.CanonicalProduct;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface CanonicalProductRepository extends JpaRepository<CanonicalProduct, UUID> {
}
