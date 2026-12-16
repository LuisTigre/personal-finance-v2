package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.PlatformSettingResponse;
import com.tigtech.persfinance.catalog.domain.PlatformSetting;
import com.tigtech.persfinance.catalog.infrastructure.PlatformSettingRepository;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/**
 * Values platform admins change without a deploy. Each setting has a default and a range; a value
 * outside the range is refused, so a privacy floor (e.g. never fewer than 2 other workspaces)
 * holds whatever is sent.
 */
@Service
@RequiredArgsConstructor
public class PlatformSettingsService {

    public enum Setting {
        PRICE_MIN_OTHER_WORKSPACES("price_comparison.min_other_workspaces",
                "Minimum other workspaces",
                "Other people's prices at a store are shown, as a median, only when at least this many other workspaces bought the product there. Never below 2, so no single person's price shows.",
                3, 2, 50),
        PRICE_OTHERS_WINDOW_DAYS("price_comparison.others_window_days",
                "Others' price window (days)",
                "How far back other workspaces' purchases count towards the typical price.",
                90, 7, 365);

        final String key;
        final String label;
        final String description;
        final int defaultValue;
        final int min;
        final int max;

        Setting(String key, String label, String description, int defaultValue, int min, int max) {
            this.key = key;
            this.label = label;
            this.description = description;
            this.defaultValue = defaultValue;
            this.min = min;
            this.max = max;
        }
    }

    private final PlatformAdmins platformAdmins;
    private final PlatformSettingRepository repository;

    @Transactional(readOnly = true)
    public List<PlatformSettingResponse> list(User admin) {
        platformAdmins.requireAdmin(admin);
        return Arrays.stream(Setting.values()).map(this::response).toList();
    }

    @Transactional
    public PlatformSettingResponse update(String key, Integer value, User admin) {
        platformAdmins.requireAdmin(admin);
        Setting setting = Arrays.stream(Setting.values()).filter(s -> s.key.equals(key)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Setting not found"));
        if (value == null || value < setting.min || value > setting.max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    setting.label + " must be between " + setting.min + " and " + setting.max);
        }
        PlatformSetting row = repository.findById(setting.key)
                .orElseGet(() -> PlatformSetting.builder().key(setting.key).build());
        row.setValue(Integer.toString(value));
        row.setUpdatedBy(admin.getId());
        row.setUpdatedAt(Instant.now());
        repository.save(row);
        return response(setting);
    }

    /** The current value; the default when none is saved or the saved one is out of range. */
    @Transactional(readOnly = true)
    public int intValue(Setting setting) {
        return repository.findById(setting.key).map(row -> parse(setting, row.getValue())).orElse(setting.defaultValue);
    }

    private PlatformSettingResponse response(Setting setting) {
        PlatformSetting row = repository.findById(setting.key).orElse(null);
        return PlatformSettingResponse.builder()
                .key(setting.key)
                .label(setting.label)
                .description(setting.description)
                .value(row == null ? setting.defaultValue : parse(setting, row.getValue()))
                .defaultValue(setting.defaultValue)
                .min(setting.min)
                .max(setting.max)
                .updatedAt(row == null ? null : row.getUpdatedAt())
                .build();
    }

    private static int parse(Setting setting, String raw) {
        try {
            int value = Integer.parseInt(raw.trim());
            return value < setting.min || value > setting.max ? setting.defaultValue : value;
        } catch (RuntimeException ex) {
            return setting.defaultValue;
        }
    }
}
