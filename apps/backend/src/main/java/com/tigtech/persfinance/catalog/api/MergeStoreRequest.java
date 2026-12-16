package com.tigtech.persfinance.catalog.api;

import lombok.Data;

import java.util.UUID;

/** The store that stays. The store in the path is folded into it and removed. */
@Data
public class MergeStoreRequest {
    private UUID intoStoreId;
}
