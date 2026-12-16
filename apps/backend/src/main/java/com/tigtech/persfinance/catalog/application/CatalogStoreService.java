package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.*;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.smartshop.application.StoreCatalogOps;
import com.tigtech.persfinance.smartshop.domain.MerchantPattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

/** Admin-only store upkeep: search, rules that map bank text to a store, and merging duplicates. */
@Service
@RequiredArgsConstructor
public class CatalogStoreService {

    private final PlatformAdmins platformAdmins;
    private final StoreCatalogOps storeCatalogOps;

    public List<StoreAdminResponse> search(String query, User admin) {
        return search(query, null, admin);
    }

    public List<StoreAdminResponse> search(String query, String country, User admin) {
        platformAdmins.requireAdmin(admin);
        return storeCatalogOps.search(query, country).stream().map(CatalogStoreService::toResponse).toList();
    }

    public StoreAdminResponse create(CreateStoreRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        CreateStoreRequest body = request == null ? new CreateStoreRequest() : request;
        return toResponse(storeCatalogOps.create(new StoreCatalogOps.NewStore(body.getFullName(), body.getAcronym(),
                body.getCountry(), body.getLogoUrl(), body.getPrimaryColor(), body.getSecondaryColor(),
                body.getPatterns()), admin.getId()));
    }

    public List<StoreCountryResponse> countries(User admin) {
        platformAdmins.requireAdmin(admin);
        return storeCatalogOps.countries().entrySet().stream()
                .map(e -> new StoreCountryResponse(e.getKey(), e.getValue()))
                .toList();
    }

    public StoreAdminResponse detail(UUID storeId, User admin) {
        platformAdmins.requireAdmin(admin);
        return toResponse(storeCatalogOps.detail(storeId));
    }

    public MerchantPatternResponse addPattern(UUID storeId, CreateMerchantPatternRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        CreateMerchantPatternRequest body = request == null ? new CreateMerchantPatternRequest() : request;
        return toResponse(storeCatalogOps.addPattern(storeId, body.getPattern(), body.getCountry(),
                body.getPriority(), admin.getId()));
    }

    public void deletePattern(UUID patternId, User admin) {
        platformAdmins.requireAdmin(admin);
        storeCatalogOps.deletePattern(patternId);
    }

    public MerchantPreviewResponse preview(String text, String country, User admin) {
        platformAdmins.requireAdmin(admin);
        StoreCatalogOps.Preview preview = storeCatalogOps.preview(text, country);
        return MerchantPreviewResponse.builder()
                .text(preview.text())
                .cleaned(preview.cleaned())
                .store(preview.store() == null ? null : CatalogAdminService.toResponse(preview.store()))
                .newStoreName(preview.newStoreName())
                .build();
    }

    public StoreAdminResponse merge(UUID storeId, MergeStoreRequest request, User admin) {
        platformAdmins.requireAdmin(admin);
        UUID target = request == null ? null : request.getIntoStoreId();
        storeCatalogOps.merge(storeId, target);
        return toResponse(storeCatalogOps.detail(target));
    }

    private static StoreAdminResponse toResponse(StoreCatalogOps.StoreDetail detail) {
        return StoreAdminResponse.builder()
                .store(CatalogAdminService.toResponse(detail.store()))
                .payments(detail.payments())
                .aliases(detail.aliases())
                .patterns(detail.patterns().stream().map(CatalogStoreService::toResponse).toList())
                .build();
    }

    private static MerchantPatternResponse toResponse(MerchantPattern rule) {
        return MerchantPatternResponse.builder()
                .id(rule.getId())
                .storeId(rule.getStore().getId())
                .pattern(rule.getPattern())
                .country(rule.getCountry())
                .priority(rule.getPriority())
                .createdAt(rule.getCreatedAt())
                .build();
    }
}
