package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.infrastructure.TagDefinitionRepository;
import com.tigtech.persfinance.ledger.domain.TagDefinition;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.api.CreateTagRequest;
import com.tigtech.persfinance.ledger.api.TagResponse;
import com.tigtech.persfinance.ledger.api.UpdateTagRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class TagServiceImpl implements TagService {

    private record TagSeed(String id, String label, String colorClass, String dotColor, String hex) {}

    private static final List<TagSeed> DEFAULT_TAGS = List.of(
            new TagSeed("t1", "Personal", "bg-[#ff3b30]/10 text-[#ff3b30] border-[#ff3b30]/20", "bg-[#ff3b30]", "#ff3b30"),
            new TagSeed("t2", "Work", "bg-[#007aff]/10 text-[#007aff] border-[#007aff]/20", "bg-[#007aff]", "#007aff"),
            new TagSeed("t3", "Reimbursable", "bg-[#34c759]/10 text-[#34c759] border-[#34c759]/20", "bg-[#34c759]", "#34c759"),
            new TagSeed("t4", "Tax Deductible", "bg-[#ff9500]/10 text-[#ff9500] border-[#ff9500]/20", "bg-[#ff9500]", "#ff9500"),
            new TagSeed("t5", "Vacation", "bg-[#5856d6]/10 text-[#5856d6] border-[#5856d6]/20", "bg-[#5856d6]", "#5856d6"),
            new TagSeed("t6", "Gift", "bg-[#ff2d55]/10 text-[#ff2d55] border-[#ff2d55]/20", "bg-[#ff2d55]", "#ff2d55")
    );

    private final TagDefinitionRepository tagDefinitionRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final TransactionRepository transactionRepository;

    @Override
    public List<TagResponse> listTags(UUID environmentId, User user) {
        requireReadAccess(environmentId, user.getId());
        ensureDefaults(environmentId);
        return tagDefinitionRepository.findAllByEnvironmentIdOrderByLabelAsc(environmentId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    public TagResponse createTag(UUID environmentId, User user, CreateTagRequest request) {
        requireWriteAccess(environmentId, user.getId());

        Environment environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        String normalizedLabel = normalizeLabel(request.getLabel());
        if (tagDefinitionRepository.findByEnvironmentIdAndLabelIgnoreCase(environmentId, normalizedLabel).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tag with this label already exists in this environment");
        }

        TagDefinition tag = TagDefinition.builder()
                .id("t-" + UUID.randomUUID())
                .label(normalizedLabel)
                .colorClass(request.getColor())
                .dotColor(request.getDotColor())
                .hex(normalizeHex(request.getHex()))
                .environment(environment)
                .build();

        return toResponse(tagDefinitionRepository.save(tag));
    }

    @Override
    public TagResponse updateTag(UUID environmentId, String tagId, User user, UpdateTagRequest request) {
        requireWriteAccess(environmentId, user.getId());

        TagDefinition tag = tagDefinitionRepository.findByEnvironmentIdAndId(environmentId, tagId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tag not found"));

        if (request.getLabel() != null && !request.getLabel().isBlank()) {
            String nextLabel = normalizeLabel(request.getLabel());
            tagDefinitionRepository.findByEnvironmentIdAndLabelIgnoreCase(environmentId, nextLabel)
                    .filter(existing -> !existing.getId().equals(tag.getId()))
                    .ifPresent(existing -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Tag with this label already exists in this environment");
                    });
            tag.setLabel(nextLabel);
        }

        if (request.getColor() != null) {
            tag.setColorClass(request.getColor());
        }

        if (request.getDotColor() != null) {
            tag.setDotColor(request.getDotColor());
        }

        if (request.getHex() != null) {
            tag.setHex(normalizeHex(request.getHex()));
        }

        return toResponse(tagDefinitionRepository.save(tag));
    }

    @Override
    public void deleteTag(UUID environmentId, String tagId, User user) {
        requireWriteAccess(environmentId, user.getId());

        TagDefinition tag = tagDefinitionRepository.findByEnvironmentIdAndId(environmentId, tagId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tag not found"));

        transactionRepository.findAllByEnvironmentId(environmentId).forEach(tx -> {
            if (tx.getTagIds().remove(tagId)) {
                transactionRepository.save(tx);
            }
        });

        tagDefinitionRepository.delete(tag);
    }

    private void ensureDefaults(UUID environmentId) {
        if (!tagDefinitionRepository.findAllByEnvironmentIdOrderByLabelAsc(environmentId).isEmpty()) {
            return;
        }

        Environment environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        DEFAULT_TAGS.forEach(seed -> {
            TagDefinition tag = TagDefinition.builder()
                    .id(seed.id())
                    .label(seed.label())
                    .colorClass(seed.colorClass())
                    .dotColor(seed.dotColor())
                    .hex(seed.hex())
                    .environment(environment)
                    .build();
            tagDefinitionRepository.save(tag);
        });
    }

    private TagResponse toResponse(TagDefinition tag) {
        return TagResponse.builder()
                .id(tag.getId())
                .label(tag.getLabel())
                .color(tag.getColorClass())
                .dotColor(tag.getDotColor())
                .hex(tag.getHex())
                .build();
    }

    private void requireReadAccess(UUID envId, UUID userId) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private void requireWriteAccess(UUID envId, UUID userId) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));

        if (member.getRole() == EnvironmentRole.READ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Insufficient permissions (READ only)");
        }
    }

    private String normalizeLabel(String label) {
        String value = label == null ? "" : label.trim();
        if (value.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tag label is required");
        }
        return value;
    }

    private String normalizeHex(String value) {
        if (value == null) return null;
        String normalized = value.trim();
        if (normalized.isEmpty()) return null;
        return normalized.toLowerCase(Locale.ROOT);
    }
}
