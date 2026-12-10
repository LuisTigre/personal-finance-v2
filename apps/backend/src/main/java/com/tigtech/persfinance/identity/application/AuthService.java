package com.tigtech.persfinance.identity.application;
import com.tigtech.persfinance.identity.infrastructure.RefreshTokenRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;

import com.tigtech.persfinance.identity.domain.RefreshToken;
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

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Comparator;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    @Value("${app.jwt.access-expiration-minutes:30}")
    private long accessExpirationMinutes;

    @Value("${app.jwt.refresh-expiration-days:30}")
    private long refreshExpirationDays;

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

    @Transactional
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

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public AuthResponse refresh(String rawRefreshToken) {
        Instant now = Instant.now();
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash(rawRefreshToken))
                .orElseThrow(this::invalidRefresh);
        if (stored.getRevokedAt() != null) {
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), now);
            throw invalidRefresh();
        }
        if (!stored.getExpiresAt().isAfter(now) || stored.getUser().getStatus() == UserStatus.DELETED) {
            stored.setRevokedAt(now);
            refreshTokenRepository.save(stored);
            throw invalidRefresh();
        }
        stored.setLastUsedAt(now);
        stored.setRevokedAt(now);
        refreshTokenRepository.save(stored);
        String nextRefresh = persistRefreshToken(stored.getUser(), stored.getFamilyId(), now);
        return response(stored.getUser(), nextRefresh, now);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenRepository.findByTokenHash(hash(rawRefreshToken)).ifPresent(stored -> {
            if (stored.getRevokedAt() == null) {
                stored.setRevokedAt(Instant.now());
                refreshTokenRepository.save(stored);
            }
        });
    }

    private AuthResponse issue(User user) {
        Instant now = Instant.now();
        String refreshToken = persistRefreshToken(user, UUID.randomUUID(), now);
        return response(user, refreshToken, now);
    }

    private AuthResponse response(User user, String refreshToken, Instant now) {
        String name = user.getDisplayName() != null ? user.getDisplayName() : user.getEmail();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getAuthId())
                .issuedAt(now)
                .expiresAt(now.plus(accessExpirationMinutes, ChronoUnit.MINUTES))
                .claim("email", user.getEmail())
                .claim("name", name)
                .claim("role", "authenticated")
                .build();

        String token = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(),
                claims
        )).getTokenValue();

        return new AuthResponse(token, user.getEmail(), name, refreshToken);
    }

    private String persistRefreshToken(User user, UUID familyId, Instant now) {
        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        String refreshToken = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        refreshTokenRepository.save(RefreshToken.builder()
                .user(user)
                .tokenHash(hash(refreshToken))
                .familyId(familyId)
                .expiresAt(now.plus(refreshExpirationDays, ChronoUnit.DAYS))
                .createdAt(now)
                .build());
        return refreshToken;
    }

    private static String hash(String refreshToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(refreshToken.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte value : digest) {
                hex.append(Character.forDigit((value >> 4) & 0xF, 16));
                hex.append(Character.forDigit(value & 0xF, 16));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    private ResponseStatusException invalidRefresh() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
    }
}
