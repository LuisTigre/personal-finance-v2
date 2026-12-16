package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.StoreCatalogResponse;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.UUID;

/**
 * Admin work on the shared catalogue. A verified bank or store keeps its badge, colours and logo
 * for everyone: users can no longer change them, so one wrong edit cannot reach every account.
 */
@Service
@RequiredArgsConstructor
public class CatalogAdminService {

    private final PlatformAdmins platformAdmins;
    private final StoreRepository storeRepository;

    @Transactional
    public StoreCatalogResponse verifyStore(UUID storeId, boolean verified, User admin) {
        platformAdmins.requireAdmin(admin);
        Store store = storeRepository.findById(storeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
        store.setVerified(verified);
        store.setVerifiedBy(verified ? admin.getId() : null);
        store.setVerifiedAt(verified ? Instant.now() : null);
        return toResponse(storeRepository.save(store));
    }


    static StoreCatalogResponse toResponse(Store store) {
        return StoreCatalogResponse.builder()
                .id(store.getId())
                .externalId(store.getExternalId())
                .fullName(store.getFullName())
                .acronym(store.getAcronym())
                .country(store.getCountry())
                .primaryColor(store.getPrimaryColor())
                .secondaryColor(store.getSecondaryColor())
                .logoUrl(store.getLogoUrl())
                .verified(store.isVerified())
                .verifiedAt(store.getVerifiedAt())
                .build();
    }
}
