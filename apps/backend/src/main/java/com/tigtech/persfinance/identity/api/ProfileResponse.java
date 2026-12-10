package com.tigtech.persfinance.identity.api;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ProfileResponse {
    private String userId;
    private String firstName;
    private String lastName;
    private String email;
}
