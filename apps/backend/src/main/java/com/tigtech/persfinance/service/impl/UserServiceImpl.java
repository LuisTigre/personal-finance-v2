package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.*;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.repository.UserRepository;
import com.tigtech.persfinance.service.DefaultCategoryBootstrapService;
import com.tigtech.persfinance.service.EnvironmentDataService;
import com.tigtech.persfinance.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final EnvironmentDataService environmentDataService;
    private final DefaultCategoryBootstrapService defaultCategoryBootstrapService;

    @Override
    public User getOrCreateUser(Jwt jwt) {
        String sub = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        String name = jwt.getClaimAsString("name");
        String preferredUsername = jwt.getClaimAsString("preferred_username");

        return userRepository.findByKeycloakSub(sub)
                .map(existing -> {
                    existing.setLastSeenAt(LocalDateTime.now());
                    if (email != null) existing.setEmail(email);
                    if (name != null) existing.setDisplayName(name);
                    User saved = userRepository.save(existing);
                    ensurePersonalWorkspace(saved);
                    return saved;
                })
                .orElseGet(() -> {
                    User newUser = User.builder()
                            .keycloakSub(sub)
                            .email(email)
                            .displayName(name != null ? name : preferredUsername)
                            .status(UserStatus.ACTIVE)
                            .lastSeenAt(LocalDateTime.now())
                            .build();
                    newUser = userRepository.save(newUser);

                            ensurePersonalWorkspace(newUser);

                    return newUser;
                });
    }

                    private void ensurePersonalWorkspace(User user) {
                    boolean hasPersonal = environmentMemberRepository.findAllByUserId(user.getId()).stream()
                        .map(EnvironmentMember::getEnvironment)
                        .anyMatch(environment -> environment.getType() == EnvironmentType.PERSONAL);

                    if (hasPersonal) {
                        return;
                    }

                    Environment personalEnv = Environment.builder()
                        .name("Personal Board")
                        .type(EnvironmentType.PERSONAL)
                        .baseCurrency("PLN")
                        .owner(user)
                        .build();
                    personalEnv = environmentRepository.save(personalEnv);

                    environmentMemberRepository.save(EnvironmentMember.builder()
                        .user(user)
                        .environment(personalEnv)
                        .role(EnvironmentRole.ADMIN)
                        .build());

                    defaultCategoryBootstrapService.seedDefaults(personalEnv);
                    }

    @Override
    public User findById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    @Override
    public boolean deleteOwnAccount(User user) {
        List<EnvironmentMember> memberships = environmentMemberRepository.findAllByUserId(user.getId());

        // Split memberships by workspace type
        List<EnvironmentMember> sharedMemberships = memberships.stream()
                .filter(m -> m.getEnvironment().getType() == EnvironmentType.SHARED)
                .toList();

        boolean ownsOrAdminsShared = sharedMemberships.stream()
                .anyMatch(m -> m.getRole() == EnvironmentRole.ADMIN);

        if (ownsOrAdminsShared) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "You are an admin of one or more shared workspaces. " +
                "Please delete or transfer ownership of those workspaces before deleting your account.");
        }

        boolean isMemberOfShared = !sharedMemberships.isEmpty();

        if (isMemberOfShared) {
            // Soft-delete: mark DELETED, remove from shared workspaces but keep their data
            environmentMemberRepository.deleteAll(sharedMemberships);
            user.setStatus(UserStatus.DELETED);
            userRepository.save(user);
            return false;
        }

        // Hard-delete: wipe all personal environments + user record
        List<Environment> personalEnvs = memberships.stream()
                .map(EnvironmentMember::getEnvironment)
                .toList();
        for (Environment env : personalEnvs) {
            environmentDataService.deleteEnvironmentCompletely(env);
        }
        userRepository.delete(user);
        return true;
    }
}
