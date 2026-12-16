package com.tigtech.persfinance.catalog.api;

import com.tigtech.persfinance.catalog.application.PlatformSettingsService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/settings")
@RequiredArgsConstructor
@Tag(name = "Platform settings", description = "Values platform admins change without a deploy")
@SecurityRequirement(name = "bearerAuth")
public class PlatformSettingsController {

    private final PlatformSettingsService settingsService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "Settings", description = "Each setting with its value, default and allowed range")
    public List<PlatformSettingResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return settingsService.list(userService.getOrCreateUser(jwt));
    }

    @PatchMapping("/{key}")
    @Operation(summary = "Change a setting", description = "Refused outside the setting's range")
    public PlatformSettingResponse update(@PathVariable String key, @RequestBody PlatformSettingRequest request,
                                          @AuthenticationPrincipal Jwt jwt) {
        return settingsService.update(key, request == null ? null : request.getValue(), userService.getOrCreateUser(jwt));
    }
}
