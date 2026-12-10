package com.tigtech.persfinance.identity.api;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentInvitation;
import com.tigtech.persfinance.identity.domain.EnvironmentInvitationStatus;

import com.tigtech.persfinance.identity.infrastructure.EnvironmentInvitationRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.identity.api.EnvironmentController.InvitationView;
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

@RestController
@RequestMapping("/api/v1/my/invitations")
@RequiredArgsConstructor
@Tag(name = "My Invitations", description = "View and respond to workspace invitations")
@SecurityRequirement(name = "bearerAuth")
public class MyInvitationsController {

    private final EnvironmentInvitationRepository invitationRepository;
    private final EnvironmentMemberRepository memberRepository;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "Get pending invitations for the current user")
    public List<PendingInvitationView> getMyInvitations(@AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        if (user.getEmail() == null) return List.of();

        return invitationRepository
                .findAllByInvitedEmailIgnoreCaseAndStatus(user.getEmail(), EnvironmentInvitationStatus.PENDING)
                .stream()
                .filter(inv -> inv.getExpiresAt().isAfter(Instant.now()))
                .map(PendingInvitationView::from)
                .toList();
    }

    @PostMapping("/{token}/accept")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Accept a workspace invitation")
    public void acceptInvitation(@AuthenticationPrincipal Jwt jwt, @PathVariable String token) {
        User user = userService.getOrCreateUser(jwt);
        EnvironmentInvitation invitation = findValidInvitation(token, user);

        // Check not already a member
        memberRepository.findByEnvironmentIdAndUserId(invitation.getEnvironment().getId(), user.getId())
                .ifPresent(m -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "You are already a member of this workspace");
                });

        EnvironmentMember newMember = EnvironmentMember.builder()
                .user(user)
                .environment(invitation.getEnvironment())
                .role(invitation.getRole())
                .build();
        memberRepository.save(newMember);

        invitation.setStatus(EnvironmentInvitationStatus.ACCEPTED);
        invitationRepository.save(invitation);
    }

    @PostMapping("/{token}/decline")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Decline a workspace invitation")
    public void declineInvitation(@AuthenticationPrincipal Jwt jwt, @PathVariable String token) {
        User user = userService.getOrCreateUser(jwt);
        EnvironmentInvitation invitation = findValidInvitation(token, user);
        invitation.setStatus(EnvironmentInvitationStatus.DECLINED);
        invitationRepository.save(invitation);
    }

    private EnvironmentInvitation findValidInvitation(String token, User user) {
        EnvironmentInvitation invitation = invitationRepository.findByToken(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invitation not found"));

        if (user.getEmail() == null || !user.getEmail().equalsIgnoreCase(invitation.getInvitedEmail())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This invitation is not for your account");
        }

        if (invitation.getStatus() != EnvironmentInvitationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.GONE, "This invitation has already been " + invitation.getStatus().name().toLowerCase());
        }

        if (invitation.getExpiresAt().isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "This invitation has expired");
        }

        return invitation;
    }

    public record PendingInvitationView(
            String token,
            String workspaceId,
            String workspaceName,
            String workspaceType,
            String invitedByName,
            String role,
            Instant createdAt,
            Instant expiresAt
    ) {
        static PendingInvitationView from(EnvironmentInvitation inv) {
            String inviterName = inv.getInvitedBy().getDisplayName() != null
                    ? inv.getInvitedBy().getDisplayName()
                    : inv.getInvitedBy().getEmail();
            return new PendingInvitationView(
                    inv.getToken(),
                    inv.getEnvironment().getId().toString(),
                    inv.getEnvironment().getName(),
                    inv.getEnvironment().getType().name(),
                    inviterName,
                    inv.getRole().name(),
                    inv.getCreatedAt(),
                    inv.getExpiresAt()
            );
        }
    }
}
