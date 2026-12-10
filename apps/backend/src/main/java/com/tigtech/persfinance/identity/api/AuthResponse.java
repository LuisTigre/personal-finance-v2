package com.tigtech.persfinance.identity.api;

public record AuthResponse(String token, String email, String displayName, String refreshToken) {}
