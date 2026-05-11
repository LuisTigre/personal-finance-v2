package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.service.UserService;
import com.tigtech.persfinance.web.dto.ProfileResponse;
import com.tigtech.persfinance.web.dto.ProfileUpdateRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me/profile")
@RequiredArgsConstructor
public class MeProfileController {

    private final UserService userService;

    @PutMapping
    public ProfileResponse updateProfile(@AuthenticationPrincipal Jwt jwt, 
                                         @Valid @RequestBody ProfileUpdateRequest request) {
        User user = userService.getOrCreateUser(jwt);
        
        if (request.getFirstName() != null || request.getLastName() != null) {
            String fullName = (request.getFirstName() != null ? request.getFirstName() : "") + " " + 
                              (request.getLastName() != null ? request.getLastName() : "");
            user.setDisplayName(fullName.trim());
            userService.updateUser(user);
        }
        
        String firstName = request.getFirstName();
        String lastName = request.getLastName();
        
        if (firstName == null) {
            // Split display name as fallback
            String display = user.getDisplayName();
            if (display != null && display.contains(" ")) {
                firstName = display.substring(0, display.lastIndexOf(" "));
            } else {
                firstName = display;
            }
        }
        if (lastName == null) {
            String display = user.getDisplayName();
            if (display != null && display.contains(" ")) {
                lastName = display.substring(display.lastIndexOf(" ") + 1);
            }
        }
        
        return ProfileResponse.builder()
                .userId(user.getAuthId())
                .email(user.getEmail())
                .firstName(firstName)
                .lastName(lastName)
                .build();
    }
}
