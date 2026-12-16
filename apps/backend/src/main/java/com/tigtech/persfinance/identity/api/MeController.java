package com.tigtech.persfinance.identity.api;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import com.tigtech.persfinance.identity.application.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping(value = "/api/me", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
public class MeController {

    private final UserRepository userRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final UserService userService;

    @GetMapping
    @Transactional
    public UserResponse me(JwtAuthenticationToken authentication) {
        try {
            String sub = authentication.getToken().getSubject();
            String username = authentication.getToken().getClaimAsString("preferred_username");
            String email = authentication.getToken().getClaimAsString("email");
            String name = authentication.getToken().getClaimAsString("name");
            String givenName = authentication.getToken().getClaimAsString("given_name");
            String familyName = authentication.getToken().getClaimAsString("family_name");
            String picture = authentication.getToken().getClaimAsString("picture");
            
            List<String> roles = authentication.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .toList();
            
            // 1. JIT User Provisioning + workspace creation via UserService
            User user = userService.getOrCreateUser(authentication.getToken());

            // Sync fields that UserService doesn't set (picture, display name from given/family)
            boolean dirty = false;
            if (picture != null && !picture.equals(user.getProfilePictureUrl())) {
                user.setProfilePictureUrl(picture);
                dirty = true;
            }
            if (dirty) {
                user = userRepository.save(user);
            }
            List<EnvironmentMember> memberships = environmentMemberRepository.findAllByUserId(user.getId());

            UserResponse response = new UserResponse();
            response.setId(user.getId());
            response.setFirstName(givenName != null ? givenName : user.getDisplayName());
            response.setLastName(familyName != null ? familyName : "");
            response.setEmail(user.getEmail());
            response.setPhotoUrl(user.getProfilePictureUrl());
            response.setActive(user.getStatus() == UserStatus.ACTIVE);
            response.setRole(roles.isEmpty() ? "ROLE_USER" : roles.get(0));
            response.setPlatformRole(user.getPlatformRole() == null ? "USER" : user.getPlatformRole().name());

            // 3. Populate Environments
            List<UserResponse.EnvironmentInfo> envs = memberships.stream()
                    .map(m -> {
                        UserResponse.EnvironmentInfo info = new UserResponse.EnvironmentInfo();
                        info.setId(m.getEnvironment().getId());
                        info.setName(m.getEnvironment().getName());
                        info.setType(m.getEnvironment().getType().name());
                        info.setRole(m.getRole().name());
                        return info;
                    })
                    .toList();
            response.setEnvironments(envs);

            return response;
        } catch (Exception e) {
            System.err.println("CRITICAL ERROR IN /api/me: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    @DeleteMapping
    @Transactional
    public ResponseEntity<Map<String, String>> deleteMyAccount(JwtAuthenticationToken authentication) {
        String sub = authentication.getToken().getSubject();
        User user = userRepository.findByAuthId(sub)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "User not found"));

        boolean permanentlyDeleted = userService.deleteOwnAccount(user);

        if (permanentlyDeleted) {
            return ResponseEntity.ok(Map.of("result", "deleted",
                    "message", "Your account and all associated data have been permanently deleted."));
        } else {
            return ResponseEntity.ok(Map.of("result", "deactivated",
                    "message", "Your account has been deactivated. Your data in shared workspaces is preserved."));
        }
    }
}
