package com.tigtech.persfinance.identity.application;

import com.tigtech.persfinance.identity.domain.PlatformRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Platform admins look after the shared bank and store catalogue. The first ones come from the
 * PLATFORM_ADMIN_EMAILS setting (comma separated), so nobody has to edit the database by hand.
 * Promotion happens only at startup and only for an account that already exists, so nobody can
 * become admin by signing up later with a listed email. An email held by two accounts promotes
 * neither. Nobody is demoted here.
 */
@Component
@org.springframework.core.annotation.Order(org.springframework.core.Ordered.LOWEST_PRECEDENCE)
public class PlatformAdmins implements ApplicationRunner {

    private final UserRepository userRepository;
    private final Set<String> emails;

    public PlatformAdmins(UserRepository userRepository,
                          @Value("${app.platform-admin-emails:${PLATFORM_ADMIN_EMAILS:}}") String emails) {
        this.userRepository = userRepository;
        this.emails = Arrays.stream(emails == null ? new String[0] : emails.split(","))
                .map(email -> email.trim().toLowerCase(Locale.ROOT))
                .filter(email -> !email.isEmpty())
                .collect(Collectors.toSet());
    }

    @Override
    public void run(ApplicationArguments args) {
        for (String email : emails) {
            try {
                List<User> accounts = userRepository.findAllByEmailIgnoreCase(email);
                if (accounts.size() == 1) {
                    promoteIfListed(accounts.get(0));
                } else if (accounts.size() > 1) {
                    System.out.println("Note: Platform admin email is on more than one account; nobody promoted.");
                }
            } catch (Exception e) {
                System.out.println("Note: Could not promote platform admin: " + e.getMessage());
            }
        }
    }

    private void promoteIfListed(User user) {
        if (user.isPlatformAdmin() || user.getEmail() == null
                || !emails.contains(user.getEmail().trim().toLowerCase(Locale.ROOT))) {
            return;
        }
        user.setPlatformRole(PlatformRole.ADMIN);
        userRepository.save(user);
        System.out.println("Platform admin role given to a listed account.");
    }

    public void requireAdmin(User user) {
        if (user == null || !user.isPlatformAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a platform admin can do this");
        }
    }
}
