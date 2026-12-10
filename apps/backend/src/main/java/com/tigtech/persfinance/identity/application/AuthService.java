package com.tigtech.persfinance.identity.application;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.api.AuthResponse;
import com.tigtech.persfinance.identity.api.LoginRequest;
import com.tigtech.persfinance.identity.api.RegisterRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    @Value("${app.jwt.expiration-hours:168}")
    private long expirationHours;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        String fullName = request.fullName() == null ? null : request.fullName().trim();

        User user = findAccount(email);
        if (user != null && user.getPasswordHash() != null && !user.getPasswordHash().isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        if (user == null) {
            user = User.builder()
                    .authId(UUID.randomUUID().toString())
                    .email(email)
                    .displayName(fullName == null || fullName.isBlank() ? email : fullName)
                    .status(UserStatus.ACTIVE)
                    .build();
        } else {
            user.setEmail(email);
            if (fullName != null && !fullName.isBlank()) {
                user.setDisplayName(fullName);
            }
            if (user.getStatus() == null) {
                user.setStatus(UserStatus.ACTIVE);
            }
        }

        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user = userRepository.save(user);
        return issue(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();
        User user = findAccount(email);
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid login credentials");
        }

        if (user.getStatus() == UserStatus.DELETED
                || user.getPasswordHash() == null
                || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid login credentials");
        }

        return issue(user);
    }

    /**
     * One row per email. If a duplicate exists, keep the account that can sign in,
     * then the oldest, so login does not fail with a non-unique result.
     */
    private User findAccount(String email) {
        return userRepository.findAllByEmailIgnoreCase(email).stream()
                .min(Comparator
                        .comparing((User candidate) -> candidate.getPasswordHash() == null || candidate.getPasswordHash().isBlank())
                        .thenComparing(User::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(User::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .orElse(null);
    }

    private AuthResponse issue(User user) {
        Instant now = Instant.now();
        String name = user.getDisplayName() != null ? user.getDisplayName() : user.getEmail();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getAuthId())
                .issuedAt(now)
                .expiresAt(now.plus(expirationHours, ChronoUnit.HOURS))
                .claim("email", user.getEmail())
                .claim("name", name)
                .claim("role", "authenticated")
                .build();

        String token = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(),
                claims
        )).getTokenValue();

        return new AuthResponse(token, user.getEmail(), name);
    }
}
