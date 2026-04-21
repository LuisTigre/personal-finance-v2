package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.domain.UserStatus;
import com.tigtech.persfinance.repository.UserRepository;
import com.tigtech.persfinance.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;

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
                    return userRepository.save(existing);
                })
                .orElseGet(() -> {
                    User newUser = User.builder()
                            .keycloakSub(sub)
                            .email(email)
                            .displayName(name != null ? name : preferredUsername)
                            .status(UserStatus.ACTIVE)
                            .lastSeenAt(LocalDateTime.now())
                            .build();
                    return userRepository.save(newUser);
                });
    }

    @Override
    public User findById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
