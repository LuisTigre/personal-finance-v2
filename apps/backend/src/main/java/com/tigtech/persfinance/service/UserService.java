package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.User;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.UUID;

public interface UserService {
    User getOrCreateUser(Jwt jwt);
    User findById(UUID id);
}
