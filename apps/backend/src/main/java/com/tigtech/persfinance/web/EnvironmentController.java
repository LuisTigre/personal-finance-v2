package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.EnvironmentMember;
import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments")
@RequiredArgsConstructor
@Tag(name = "Environments", description = "Space/Environment management")
@SecurityRequirement(name = "bearerAuth")
public class EnvironmentController {

    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List all environments the user belongs to")
    public List<Environment> getMyEnvironments(@AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return environmentMemberRepository.findAllByUserId(user.getId()).stream()
                .map(EnvironmentMember::getEnvironment)
                .toList();
    }

    @PostMapping
    @Operation(summary = "Create a new environment")
    public Environment createEnvironment(@AuthenticationPrincipal Jwt jwt, @RequestBody Environment environment) {
        User user = userService.getOrCreateUser(jwt);
        environment.setOwner(user);
        return environmentRepository.save(environment);
    }
}
