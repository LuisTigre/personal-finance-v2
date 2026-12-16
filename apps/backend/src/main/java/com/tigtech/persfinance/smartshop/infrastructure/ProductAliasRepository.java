package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.ProductAlias;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductAliasRepository extends JpaRepository<ProductAlias, UUID> {
    Optional<ProductAlias> findByStore_IdAndRawReceiptText(UUID storeId, String rawReceiptText);

    List<ProductAlias> findAllByCatalogItem_IdIn(Collection<UUID> catalogItemIds);

    /** A store's receipt text, whatever its letter case. */
    Optional<ProductAlias> findFirstByStore_IdAndRawReceiptTextIgnoreCase(UUID storeId, String rawReceiptText);

    /** Receipt texts not linked to a product yet and not set aside, most seen first. */
    @Query("select a from ProductAlias a join fetch a.store s"
            + " where a.catalogItem is null and a.needsReview = true"
            + " and (:country is null or s.country = :country)"
            + " and (:query is null or upper(a.rawReceiptText) like :query or upper(s.fullName) like :query)"
            + " order by a.seenCount desc, a.lastSeenAt desc")
    List<ProductAlias> findUnlinked(@Param("query") String query, @Param("country") String country, Pageable page);

    @Query("select count(a) from ProductAlias a where a.catalogItem is null and a.needsReview = true")
    long countUnlinked();
}
