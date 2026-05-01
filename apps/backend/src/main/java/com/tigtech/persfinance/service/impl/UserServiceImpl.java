package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.*;
import com.tigtech.persfinance.repository.AccountRepository;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.repository.TransactionRepository;
import com.tigtech.persfinance.repository.UserRepository;
import com.tigtech.persfinance.service.EnvironmentDataService;
import com.tigtech.persfinance.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
@RequiredArgsConstructor
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final EnvironmentDataService environmentDataService;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final PlatformTransactionManager transactionManager;

    /**
     * Per-user lock used to serialize "ensure personal workspace" on first login,
     * so concurrent first requests (e.g. /api/me + /accounts + /categories) don't
     * each create a duplicate Personal Board.
     */
    private static final ConcurrentMap<String, Object> personalWorkspaceLocks = new ConcurrentHashMap<>();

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
                    // Self-heal: collapse any pre-existing duplicate Personal Boards.
                    pruneDuplicatePersonalEnvironments(user);

                    // Fast path: already has a personal env.
                    if (hasPersonalEnvironment(user.getId())) {
                        return;
                    }

                    // Slow path: serialize creation per user to avoid races between
                    // concurrent first requests creating duplicate Personal Boards.
                    // Use REQUIRES_NEW so the create+commit happens *inside* the
                    // synchronized block; otherwise the outer @Transactional would
                    // only commit after the lock is released, allowing another
                    // waiting thread to read no-personal-env and create a duplicate.
                    Object lock = personalWorkspaceLocks.computeIfAbsent(user.getKeycloakSub(), k -> new Object());
                    synchronized (lock) {
                        try {
                            TransactionTemplate tx = new TransactionTemplate(transactionManager);
                            tx.setPropagationBehavior(TransactionTemplate.PROPAGATION_REQUIRES_NEW);
                            tx.executeWithoutResult(status -> {
                                User managedUser = userRepository.findById(user.getId()).orElse(null);
                                // On very first login, user creation may still be in the outer transaction,
                                // so REQUIRES_NEW cannot see it yet. Skip here and let the next request
                                // create the personal workspace once the user row is committed.
                                if (managedUser == null) {
                                    return;
                                }

                                if (hasPersonalEnvironment(user.getId())) {
                                    return;
                                }

                                Environment personalEnv = Environment.builder()
                                    .name("Personal Board")
                                    .type(EnvironmentType.PERSONAL)
                                    .baseCurrency("PLN")
                                    .owner(managedUser)
                                    .build();
                                personalEnv = environmentRepository.save(personalEnv);

                                environmentMemberRepository.save(EnvironmentMember.builder()
                                    .user(managedUser)
                                    .environment(personalEnv)
                                    .role(EnvironmentRole.ADMIN)
                                    .build());

                                // Categories will be seeded when the first account is created,
                                // allowing the user's selected currency to be used instead of hardcoded PLN
                            });
                        } finally {
                            personalWorkspaceLocks.remove(user.getKeycloakSub(), lock);
                        }
                    }
                    }

                    private boolean hasPersonalEnvironment(UUID userId) {
                        return environmentMemberRepository.findAllByUserId(userId).stream()
                            .map(EnvironmentMember::getEnvironment)
                            .anyMatch(environment -> environment.getType() == EnvironmentType.PERSONAL);
                    }

                    /**
                     * Removes empty duplicate Personal Boards owned by this user, keeping
                     * only the oldest one. An env is considered empty when it has no
                     * accounts and no transactions yet.
                     */
                    private void pruneDuplicatePersonalEnvironments(User user) {
                        List<Environment> personalEnvs = environmentMemberRepository.findAllByUserId(user.getId()).stream()
                            .map(EnvironmentMember::getEnvironment)
                            .filter(env -> env.getType() == EnvironmentType.PERSONAL)
                            .filter(env -> env.getOwner() != null && env.getOwner().getId().equals(user.getId()))
                            .sorted((a, b) -> {
                                if (a.getCreatedAt() == null && b.getCreatedAt() == null) return 0;
                                if (a.getCreatedAt() == null) return 1;
                                if (b.getCreatedAt() == null) return -1;
                                return a.getCreatedAt().compareTo(b.getCreatedAt());
                            })
                            .toList();

                        if (personalEnvs.size() <= 1) {
                            return;
                        }

                        // Keep the oldest, drop the rest if they are empty.
                        for (int i = 1; i < personalEnvs.size(); i++) {
                            Environment dup = personalEnvs.get(i);
                            boolean hasAccounts = !accountRepository.findAllByEnvironmentId(dup.getId()).isEmpty();
                            boolean hasTransactions = transactionRepository.existsByEnvironmentId(dup.getId());
                            if (hasAccounts || hasTransactions) {
                                continue;
                            }
                            environmentDataService.deleteEnvironmentCompletely(dup);
                        }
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
