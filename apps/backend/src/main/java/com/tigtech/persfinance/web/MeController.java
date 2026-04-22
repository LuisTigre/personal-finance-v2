package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.*;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.UserRepository;
import com.tigtech.persfinance.service.UserService;
import com.tigtech.persfinance.web.dto.UserResponse;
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
import java.time.LocalDateTime;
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
            
            // 1. JIT User Provisioning
            User user = userRepository.findByKeycloakSub(sub)
                .map(existing -> {
                    existing.setLastSeenAt(LocalDateTime.now());
                    if (email != null) existing.setEmail(email);
                    if (name != null) existing.setDisplayName(name);
                    if (picture != null) existing.setProfilePictureUrl(picture);
                    return userRepository.save(existing);
                })
                .orElseGet(() -> {
                    User newUser = User.builder()
                            .keycloakSub(sub)
                            .email(email)
                            .displayName(name != null ? name : username)
                            .profilePictureUrl(picture)
                            .status(UserStatus.ACTIVE)
                            .lastSeenAt(LocalDateTime.now())
                            .build();
                    return userRepository.save(newUser);
                });

            // 2. Load memberships (Personal Board is created atomically in UserService on first login)
            List<EnvironmentMember> memberships = environmentMemberRepository.findAllByUserId(user.getId());

            UserResponse response = new UserResponse();
            response.setId(user.getId());
            response.setFirstName(givenName != null ? givenName : user.getDisplayName());
            response.setLastName(familyName != null ? familyName : "");
            response.setEmail(user.getEmail());
            response.setPhotoUrl(user.getProfilePictureUrl());
            response.setActive(user.getStatus() == UserStatus.ACTIVE);
            response.setRole(roles.isEmpty() ? "ROLE_USER" : roles.get(0));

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
        User user = userRepository.findByKeycloakSub(sub)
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
