package com.tigtech.persfinance.web.dto;

import lombok.Getter;
import lombok.Setter;
import java.util.UUID;
import java.util.List;

@Getter
@Setter
public class UserResponse {
    private UUID id;
    private String firstName;
    private String lastName;
    private String email;
    private String photoUrl;
    private String role;
    private boolean active;
    
    private List<EnvironmentInfo> environments;

    @Getter
    @Setter
    public static class EnvironmentInfo {
        private UUID id;
        private String name;
        private String type;
        private String role;
    }
}
