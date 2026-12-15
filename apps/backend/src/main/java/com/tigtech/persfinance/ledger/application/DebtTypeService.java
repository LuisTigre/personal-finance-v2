package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.api.DebtTypeRequest;
import com.tigtech.persfinance.ledger.api.DebtTypeResponse;
import com.tigtech.persfinance.ledger.domain.DebtType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.DebtTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

/**
 * The debt types of an environment. Every environment starts with the defaults
 * below; admins can add, rename, reorder and delete them. Deleting a type keeps
 * its debts, which are left without a type.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class DebtTypeService {

    /** Name of the default type given to debts that existed before types. */
    public static final String PERSONAL = "Personal";

    public record Default(String name, String emoji) {
    }

    public static final List<Default> DEFAULTS = List.of(
            new Default(PERSONAL, "🤝"),
            new Default("Bank loan", "🏦"),
            new Default("Mortgage", "🏠"),
            new Default("Car loan", "🚗"),
            new Default("Student loan", "🎓"),
            new Default("Other", "📄"));

    private final DebtTypeRepository debtTypeRepository;
    private final AccountRepository accountRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;

    /** Adds the default types to an environment that has none. */
    public void seedDefaults(Environment environment) {
        if (debtTypeRepository.existsByEnvironmentId(environment.getId())) {
            return;
        }
        int order = 1;
        for (Default type : DEFAULTS) {
            debtTypeRepository.save(DebtType.builder()
                    .environment(environment)
                    .name(type.name())
                    .emoji(type.emoji())
                    .sortOrder(order++)
                    .build());
        }
    }

    @Transactional(readOnly = true)
    public List<DebtTypeResponse> list(UUID environmentId, User user) {
        requireMember(environmentId, user);
        return debtTypeRepository.findAllByEnvironmentIdOrderBySortOrderAscNameAsc(environmentId).stream()
                .map(this::toResponse)
                .toList();
    }

    public DebtTypeResponse create(UUID environmentId, User user, DebtTypeRequest request) {
        requireAdmin(environmentId, user);
        Environment environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));
        String name = cleanName(request.name());
        if (debtTypeRepository.existsByEnvironmentIdAndNameIgnoreCase(environmentId, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A debt type named \"" + name + "\" already exists");
        }
        int sortOrder = request.sortOrder() != null
                ? request.sortOrder()
                : debtTypeRepository.findAllByEnvironmentIdOrderBySortOrderAscNameAsc(environmentId).stream()
                        .mapToInt(DebtType::getSortOrder).max().orElse(0) + 1;
        DebtType saved = debtTypeRepository.save(DebtType.builder()
                .environment(environment)
                .name(name)
                .emoji(cleanEmoji(request.emoji()))
                .sortOrder(sortOrder)
                .createdBy(user)
                .updatedBy(user)
                .build());
        return toResponse(saved);
    }

    public DebtTypeResponse update(UUID environmentId, UUID debtTypeId, User user, DebtTypeRequest request) {
        requireAdmin(environmentId, user);
        DebtType type = find(environmentId, debtTypeId);
        String name = cleanName(request.name());
        if (debtTypeRepository.existsByEnvironmentIdAndNameIgnoreCaseAndIdNot(environmentId, name, debtTypeId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A debt type named \"" + name + "\" already exists");
        }
        type.setName(name);
        type.setEmoji(cleanEmoji(request.emoji()));
        if (request.sortOrder() != null) {
            type.setSortOrder(request.sortOrder());
        }
        type.setUpdatedBy(user);
        return toResponse(debtTypeRepository.save(type));
    }

    /** Deletes a type. Its debts stay, without a type. */
    public void delete(UUID environmentId, UUID debtTypeId, User user) {
        requireAdmin(environmentId, user);
        DebtType type = find(environmentId, debtTypeId);
        accountRepository.clearDebtType(type.getId());
        debtTypeRepository.delete(type);
    }

    /** The type with this id in this environment, for linking a debt account to it. */
    @Transactional(readOnly = true)
    public DebtType find(UUID environmentId, UUID debtTypeId) {
        return debtTypeRepository.findByIdAndEnvironmentId(debtTypeId, environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Debt type not found"));
    }

    private DebtTypeResponse toResponse(DebtType type) {
        return new DebtTypeResponse(type.getId(), type.getName(), type.getEmoji(), type.getSortOrder(),
                accountRepository.countByDebtTypeIdAndActiveTrue(type.getId()));
    }

    private static String cleanName(String raw) {
        String name = raw == null ? "" : raw.trim();
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is required");
        }
        if (name.length() > 60) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is too long");
        }
        return name;
    }

    private static String cleanEmoji(String raw) {
        return raw == null || raw.isBlank() ? null : raw.trim();
    }

    private void requireMember(UUID environmentId, User user) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private void requireAdmin(UUID environmentId, User user) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
        if (member.getRole() != EnvironmentRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
        }
    }
}
