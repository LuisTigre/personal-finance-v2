package com.tigtech.persfinance.identity.application;
import com.tigtech.persfinance.identity.domain.User;

import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Optional;
import java.util.UUID;

public interface UserService {
    User getOrCreateUser(Jwt jwt);
    User updateUser(User user);
    User findById(UUID id);

    /**
     * Deletes or deactivates the user's own account.
     *
     * Rules:
     *  - If the user owns or is an ADMIN of any SHARED workspace → throws 409 (must handle shared workspaces first)
     *  - If the user is only a member (not owner/admin) of shared workspaces → soft-delete (DELETED status, data retained)
     *  - If the user has no shared workspace involvement → hard-delete (all personal data removed permanently)
     *
     * @return true if permanently deleted, false if soft-deleted
     */
    boolean deleteOwnAccount(User user);
    Optional<User> findByEmail(String email);
}
