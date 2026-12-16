package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;

/** A setting admins can change, with its current value and the range it must stay in. */
@Data
@Builder
public class PlatformSettingResponse {
    private String key;
    private String label;
    private String description;
    private int value;
    private int defaultValue;
    private int min;
    private int max;
    /** Null while the default is in use. */
    private Instant updatedAt;
}
