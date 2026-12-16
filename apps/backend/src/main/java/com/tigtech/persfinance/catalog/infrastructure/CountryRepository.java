package com.tigtech.persfinance.catalog.infrastructure;

import com.tigtech.persfinance.catalog.domain.Country;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CountryRepository extends JpaRepository<Country, String> {
    List<Country> findAllByOrderByNameAsc();
}
