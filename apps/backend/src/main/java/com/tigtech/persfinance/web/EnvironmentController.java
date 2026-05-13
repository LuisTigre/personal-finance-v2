package com.tigtech.persfinance.web;

import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.EnvironmentInvitation;
import com.tigtech.persfinance.domain.EnvironmentInvitationStatus;
import com.tigtech.persfinance.domain.EnvironmentMember;
import com.tigtech.persfinance.domain.EnvironmentRole;
import com.tigtech.persfinance.domain.EnvironmentType;
import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.repository.BudgetDefinitionRepository;
import com.tigtech.persfinance.repository.EnvironmentInvitationRepository;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.repository.TransactionRepository;
import com.tigtech.persfinance.service.DefaultCategoryBootstrapService;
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

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments")
@RequiredArgsConstructor
@Tag(name = "Environments", description = "Space/Environment management")
@SecurityRequirement(name = "bearerAuth")
public class EnvironmentController {

    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final EnvironmentInvitationRepository environmentInvitationRepository;
    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final TransactionRepository transactionRepository;
    private final EnvironmentDataService environmentDataService;
    private final DefaultCategoryBootstrapService defaultCategoryBootstrapService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List all environments the user belongs to")
    public List<EnvironmentView> getMyEnvironments(@AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return environmentMemberRepository.findAllByUserId(user.getId()).stream()
                .map(EnvironmentView::from)
                .toList();
    }

    @PostMapping
    @Transactional
    @Operation(summary = "Create a new environment")
    public EnvironmentView createEnvironment(@AuthenticationPrincipal Jwt jwt, @RequestBody EnvironmentMutationRequest request) {
        if (request.name() == null || request.name().isBlank() || request.type() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name and type are required");
        }

        User user = userService.getOrCreateUser(jwt);
        enforceSinglePersonalWorkspace(user.getId(), request.type(), null);

        Environment firstWorkspace = environmentMemberRepository.findAllByUserId(user.getId()).stream()
                .map(EnvironmentMember::getEnvironment)
                .min(java.util.Comparator.comparing(Environment::getCreatedAt))
                .orElse(null);

        Environment environment = Environment.builder()
                .name(request.name().trim())
                .type(request.type())
                .baseCurrency(resolveBaseCurrency(request.baseCurrency(), "PLN"))
                .build();
        environment.setOwner(user);
        Environment saved = environmentRepository.save(environment);

        EnvironmentMember member = EnvironmentMember.builder()
                .user(user)
                .environment(saved)
                .role(EnvironmentRole.ADMIN)
                .build();
        environmentMemberRepository.save(member);

        if (firstWorkspace != null) {
            defaultCategoryBootstrapService.copyExpenseCategoriesFromEnvironment(firstWorkspace, saved);
        }

        return EnvironmentView.from(member);
    }

    @PutMapping("/{environmentId}")
    @Transactional
    @Operation(summary = "Update an environment")
    public EnvironmentView updateEnvironment(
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
        enforceSinglePersonalWorkspace(user.getId(), request.type(), environmentId);

        Environment environment = membership.getEnvironment();
        String currentBaseCurrency = environment.getBaseCurrency() != null ? environment.getBaseCurrency() : "PLN";
        String requestedBaseCurrency = resolveBaseCurrency(request.baseCurrency(), currentBaseCurrency);
        boolean currencyChanged = !currentBaseCurrency.equals(requestedBaseCurrency);

        if (currencyChanged && transactionRepository.existsByEnvironmentId(environmentId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Workspace currency cannot be changed after transactions exist");
        }

        environment.setName(request.name().trim());
        environment.setType(request.type());
        environment.setBaseCurrency(requestedBaseCurrency);
        environmentRepository.save(environment);

        if (currencyChanged) {
            var definitions = budgetDefinitionRepository.findAllByEnvironmentId(environmentId);
            for (var definition : definitions) {
                definition.setCurrency(requestedBaseCurrency);
            }
            budgetDefinitionRepository.saveAll(definitions);
        }

        return EnvironmentView.from(membership);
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

    private void enforceSinglePersonalWorkspace(UUID userId, EnvironmentType requestedType, UUID currentEnvironmentId) {
        if (requestedType != EnvironmentType.PERSONAL) {
            return;
        }

        boolean hasOtherPersonal = environmentMemberRepository.findAllByUserId(userId).stream()
                .map(EnvironmentMember::getEnvironment)
                .anyMatch(environment -> environment.getType() == EnvironmentType.PERSONAL
                        && (currentEnvironmentId == null || !environment.getId().equals(currentEnvironmentId)));

        if (hasOtherPersonal) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You can only have one personal workspace.");
        }
    }

    // ── Invitation endpoints ─────────────────────────────────────────────────

    @PostMapping("/{environmentId}/invitations")
    @Transactional
    @Operation(summary = "Invite a user to this workspace by email")
    public InvitationView inviteUser(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID environmentId,
            @RequestBody InviteRequest request
    ) {
        if (request.email() == null || request.email().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email is required");
        }
        String email = request.email().trim().toLowerCase();

        User actor = userService.getOrCreateUser(jwt);
        EnvironmentMember membership = requireMembership(environmentId, actor.getId());
        requireAdmin(membership);

        // Prevent re-inviting the actor themselves
        if (email.equalsIgnoreCase(actor.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot invite yourself");
        }

        // Only allow inviting existing users
        if (userService.findByEmail(email).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, 
                    "User with email " + email + " does not have an account yet. " +
                    "They must sign in once before they can be invited to a workspace.");
        }

        // Check whether this email already has a pending invite or is already a member
        environmentInvitationRepository
                .findByEnvironmentIdAndInvitedEmailIgnoreCase(environmentId, email)
                .ifPresent(existing -> {
                    if (existing.getStatus() == EnvironmentInvitationStatus.PENDING && existing.getExpiresAt().isAfter(Instant.now())) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "An active invitation already exists for this email");
                    }
                    // Revoke old invite so a fresh one can be created
                    existing.setStatus(EnvironmentInvitationStatus.REVOKED);
                    environmentInvitationRepository.save(existing);
                });

        EnvironmentInvitation invitation = EnvironmentInvitation.builder()
                .environment(membership.getEnvironment())
                .invitedBy(actor)
                .invitedEmail(email)
                .role(request.role() != null ? request.role() : EnvironmentRole.WRITE)
                .build();
        EnvironmentInvitation saved = environmentInvitationRepository.save(invitation);
        return InvitationView.from(saved);
    }

    @GetMapping("/{environmentId}/invitations")
    @Operation(summary = "List invitations for a workspace")
    public List<InvitationView> listInvitations(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID environmentId
    ) {
        User user = userService.getOrCreateUser(jwt);
        requireMembership(environmentId, user.getId());
        return environmentInvitationRepository
                .findAllByEnvironmentIdOrderByCreatedAtDesc(environmentId)
                .stream()
                .map(InvitationView::from)
                .toList();
    }

    @DeleteMapping("/{environmentId}/invitations/{invitationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    @Operation(summary = "Revoke a pending invitation")
    public void revokeInvitation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID environmentId,
            @PathVariable UUID invitationId
    ) {
        User user = userService.getOrCreateUser(jwt);
        EnvironmentMember membership = requireMembership(environmentId, user.getId());
        requireAdmin(membership);

        EnvironmentInvitation invitation = environmentInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invitation not found"));

        if (!invitation.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Invitation not found");
        }

        invitation.setStatus(EnvironmentInvitationStatus.REVOKED);
        environmentInvitationRepository.save(invitation);
    }

    public record InviteRequest(String email, EnvironmentRole role) {}

    public record InvitationView(
            UUID id,
            String invitedEmail,
            String invitedByName,
            EnvironmentInvitationStatus status,
            EnvironmentRole role,
            Instant createdAt,
            Instant expiresAt
    ) {
        static InvitationView from(EnvironmentInvitation inv) {
            String inviterName = inv.getInvitedBy().getDisplayName() != null
                    ? inv.getInvitedBy().getDisplayName()
                    : inv.getInvitedBy().getEmail();
            return new InvitationView(
                    inv.getId(),
                    inv.getInvitedEmail(),
                    inviterName,
                    inv.getStatus(),
                    inv.getRole(),
                    inv.getCreatedAt(),
                    inv.getExpiresAt()
            );
        }
    }

    private static final Set<String> ALLOWED_BASE_CURRENCIES = Set.of("EUR", "USD", "PLN", "AOA");

    private String resolveBaseCurrency(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String normalized = raw.trim().toUpperCase(java.util.Locale.ROOT);
        if (!ALLOWED_BASE_CURRENCIES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Unsupported base currency. Allowed: EUR, USD, PLN, AOA");
        }
        return normalized;
    }

    public record EnvironmentMutationRequest(String name, EnvironmentType type, String baseCurrency) {}

    public record EnvironmentView(
            UUID id,
            String name,
            EnvironmentType type,
            EnvironmentRole role,
            String baseCurrency
    ) {
        static EnvironmentView from(EnvironmentMember membership) {
            Environment environment = membership.getEnvironment();
            return new EnvironmentView(
                    environment.getId(),
                    environment.getName(),
                    environment.getType(),
                    membership.getRole(),
                    environment.getBaseCurrency() != null ? environment.getBaseCurrency() : "PLN"
            );
        }
    }
}
