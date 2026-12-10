package com.tigtech.persfinance.identity.application;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentInvitationRepository;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.application.DefaultCategoryBootstrapService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
@RequiredArgsConstructor
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final EnvironmentInvitationRepository invitationRepository;
    private final EnvironmentDataService environmentDataService;
    private final DefaultCategoryBootstrapService defaultCategoryBootstrapService;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;

    /**
     * Per-user lock used to serialize "ensure personal workspace" on first login,
     * so concurrent first requests (e.g. /api/me + /accounts + /categories) don't
     * each create a duplicate Personal Board.
     */
    private static final ConcurrentMap<String, Object> personalWorkspaceLocks = new ConcurrentHashMap<>();

    @Override
    public User getOrCreateUser(Jwt jwt) {
        String authId = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        String name = jwt.getClaimAsString("name");
        if (name == null) {
            Map<String, Object> userMetadata = jwt.getClaimAsMap("user_metadata");
            if (userMetadata != null && userMetadata.get("full_name") != null) {
                name = userMetadata.get("full_name").toString();
            }
        }

        final String finalName = name;
        return userRepository.findByAuthId(authId)
                .map(existing -> {
                    existing.setLastSeenAt(LocalDateTime.now());
                    if (email != null && emailIsFree(email, existing.getId())) existing.setEmail(email);
                    if (finalName != null) existing.setDisplayName(finalName);
                    User saved = userRepository.save(existing);
                    ensurePersonalWorkspace(saved);

                    // Final check to fulfill the atomic requirement: if workspace is missing, roll back everything.
                    if (!hasPersonalEnvironment(saved.getId())) {
                        throw new IllegalStateException("Failed to ensure personal workspace for user. Transaction rolling back.");
                    }

                    return saved;
                })
                .orElseGet(() -> {
                    User newUser = User.builder()
                            .authId(authId)
                            .email(email != null && emailIsFree(email, null) ? email : null)
                            .displayName(finalName)
                            .status(UserStatus.ACTIVE)
                            .lastSeenAt(LocalDateTime.now())
                            .build();
                    newUser = userRepository.save(newUser);

                    ensurePersonalWorkspace(newUser);

                    // Final check to fulfill the atomic requirement: if workspace is missing, roll back everything.
                    if (!hasPersonalEnvironment(newUser.getId())) {
                        throw new IllegalStateException("Failed to create personal workspace for new user. Transaction rolling back.");
                    }

                    return newUser;
                });
    }

    /** True when no other user already owns this email. */
    private boolean emailIsFree(String email, UUID exceptUserId) {
        return userRepository.findAllByEmailIgnoreCase(email).stream()
                .noneMatch(other -> exceptUserId == null || !other.getId().equals(exceptUserId));
    }

    @Override
    public User updateUser(User user) {
        return userRepository.save(user);
    }

    private void ensurePersonalWorkspace(User user) {
        // Self-heal: collapse any pre-existing duplicate Personal Boards.
        pruneDuplicatePersonalEnvironments(user);

        // Fast path: already has a personal env.
        if (hasPersonalEnvironment(user.getId())) {
            return;
        }

        Object lock = personalWorkspaceLocks.computeIfAbsent(user.getAuthId(), k -> new Object());
        synchronized (lock) {
            // Re-check after acquiring lock
            if (hasPersonalEnvironment(user.getId())) {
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

            // Seed default categories for the new personal workspace
            defaultCategoryBootstrapService.seedDefaults(personalEnv);
            
            personalWorkspaceLocks.remove(user.getAuthId(), lock);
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

    @Override
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }
}
