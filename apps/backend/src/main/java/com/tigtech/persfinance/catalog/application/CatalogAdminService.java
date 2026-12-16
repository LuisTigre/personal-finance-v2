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


    /** Admins only: fixes a store's name, badge, colours, logo or country for every user. */
    @Transactional
    public StoreCatalogResponse updateStore(UUID storeId, com.tigtech.persfinance.catalog.api.UpdateStoreRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        Store store = storeRepository.findById(storeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
        if (request == null) {
            return toResponse(store);
        }
        try {
            if (request.getFullName() != null) {
                String name = request.getFullName().trim();
                if (name.isEmpty() || name.length() > 120) {
                    throw new IllegalArgumentException("Name must be 1 to 120 characters");
                }
                store.setFullName(name);
            }
            if (request.getAcronym() != null) {
                store.setAcronym(com.tigtech.persfinance.shared.domain.Acronyms.normalize(request.getAcronym()));
            }
            if (request.getLogoUrl() != null) {
                store.setLogoUrl(com.tigtech.persfinance.shared.domain.LogoUrls.normalize(request.getLogoUrl()));
            }
            String primary = com.tigtech.persfinance.shared.domain.BrandColors.normalize(request.getPrimaryColor());
            if (primary != null) {
                store.setPrimaryColor(primary);
            }
            String secondary = com.tigtech.persfinance.shared.domain.BrandColors.normalize(request.getSecondaryColor());
            if (secondary != null) {
                store.setSecondaryColor(secondary);
            }
            if (request.getCountry() != null) {
                String country = request.getCountry().trim().toUpperCase(java.util.Locale.ROOT);
                if (!country.isEmpty() && !country.matches("[A-Z]{2}")) {
                    throw new IllegalArgumentException("Country must be a two-letter code, e.g. PL");
                }
                store.setCountry(country.isEmpty() ? null : country);
            }
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
        store.setUpdatedAt(Instant.now());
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
