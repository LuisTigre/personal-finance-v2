package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.EnvironmentMember;
import com.tigtech.persfinance.domain.EnvironmentRole;
import com.tigtech.persfinance.domain.EnvironmentType;
import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.service.EnvironmentDataService;
import com.tigtech.persfinance.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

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
    private final EnvironmentDataService environmentDataService;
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
    @Transactional
    @Operation(summary = "Create a new environment")
    public Environment createEnvironment(@AuthenticationPrincipal Jwt jwt, @RequestBody EnvironmentMutationRequest request) {
        if (request.name() == null || request.name().isBlank() || request.type() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name and type are required");
        }

        User user = userService.getOrCreateUser(jwt);
        Environment environment = Environment.builder()
                .name(request.name().trim())
                .type(request.type())
                .build();
        environment.setOwner(user);
        Environment saved = environmentRepository.save(environment);

        EnvironmentMember member = EnvironmentMember.builder()
                .user(user)
                .environment(saved)
                .role(EnvironmentRole.ADMIN)
                .build();
        environmentMemberRepository.save(member);

        return saved;
    }

    @PutMapping("/{environmentId}")
    @Transactional
    @Operation(summary = "Update an environment")
    public Environment updateEnvironment(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID environmentId,
            @RequestBody EnvironmentMutationRequest request
    ) {
        if (request.name() == null || request.name().isBlank() || request.type() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name and type are required");
        }

        User user = userService.getOrCreateUser(jwt);
        EnvironmentMember membership = requireMembership(environmentId, user.getId());
        requireAdmin(membership);

        Environment environment = membership.getEnvironment();
        if (environment.getType() == EnvironmentType.PERSONAL) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Default personal workspace cannot be modified");
        }

        environment.setName(request.name().trim());
        environment.setType(request.type());
        return environmentRepository.save(environment);
    }

    @DeleteMapping("/{environmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    @Operation(summary = "Delete an environment and all data inside it")
    public void deleteEnvironment(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID environmentId) {
        User user = userService.getOrCreateUser(jwt);
        if (environmentMemberRepository.findAllByUserId(user.getId()).size() <= 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot delete your only workspace");
        }

        EnvironmentMember membership = requireMembership(environmentId, user.getId());
        requireAdmin(membership);

        if (membership.getEnvironment().getType() == EnvironmentType.PERSONAL) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Default personal workspace cannot be deleted");
        }

        environmentDataService.deleteEnvironmentCompletely(membership.getEnvironment());
    }

    private EnvironmentMember requireMembership(UUID environmentId, UUID userId) {
        return environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));
    }

    private void requireAdmin(EnvironmentMember membership) {
        if (membership.getRole() != EnvironmentRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only ADMIN can modify or delete a workspace");
        }
    }

    public record EnvironmentMutationRequest(String name, EnvironmentType type) {}
}
