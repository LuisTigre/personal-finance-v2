package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.Bank;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BankRepository extends JpaRepository<Bank, UUID> {
    List<Bank> findAllByOrderByFullNameAsc();

    Optional<Bank> findByExternalId(String externalId);
}
