package com.tigtech.persfinance.identity.api;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ProfileUpdateRequest {
    @Size(max = 60)
    private String firstName;
    
    @Size(max = 60)
    private String lastName;
}
