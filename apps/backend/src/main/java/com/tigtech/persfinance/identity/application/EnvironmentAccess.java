package com.tigtech.persfinance.identity.application;

import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/**
 * Who may see or change a workspace's data: any member may read it, members with more than read
 * access may change it. Anyone else gets 403, whatever ids they send.
 */
@Component
@RequiredArgsConstructor
public class EnvironmentAccess {

    private final EnvironmentMemberRepository environmentMemberRepository;

    public void requireRead(UUID environmentId, User user) {
        member(environmentId, user);
    }

    public void requireWrite(UUID environmentId, User user) {
        if (member(environmentId, user).getRole() == EnvironmentRole.READ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Insufficient permissions (READ only)");
        }
    }

    private EnvironmentMember member(UUID environmentId, User user) {
        if (user == null || environmentId == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }
        return environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }
}
