package com.tigtech.persfinance.planning.application;
import com.tigtech.persfinance.planning.infrastructure.GoalRepository;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.planning.domain.Goal;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.planning.api.CreateGoalRequest;
import com.tigtech.persfinance.planning.api.GoalResponse;
import com.tigtech.persfinance.planning.api.UpdateGoalRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class GoalServiceImpl implements GoalService {

    private final GoalRepository goalRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;

    @Override
    @Transactional(readOnly = true)
    public List<GoalResponse> listGoals(UUID environmentId, User user) {
        requireMemberAccess(environmentId, user.getId());
        return goalRepository.findAllByEnvironment_Id(environmentId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    public GoalResponse createGoal(UUID environmentId, User user, CreateGoalRequest request) {
        requireMemberAccess(environmentId, user.getId());
        Environment environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        Goal goal = Goal.builder()
                .environment(environment)
                .name(request.getName())
                .emoji(request.getEmoji())
                .description(request.getDescription())
                .targetAmount(request.getTargetAmount() != null ? request.getTargetAmount() : BigDecimal.ZERO)
                .initialAmount(request.getInitialAmount() != null ? request.getInitialAmount() : BigDecimal.ZERO)
                .build();

        return mapToResponse(goalRepository.save(goal));
    }

    @Override
    public GoalResponse updateGoal(UUID environmentId, UUID goalId, User user, UpdateGoalRequest request) {
        requireMemberAccess(environmentId, user.getId());
        Goal goal = goalRepository.findById(goalId)
                .filter(g -> g.getEnvironment().getId().equals(environmentId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Goal not found"));

        if (request.getName() != null) goal.setName(request.getName());
        if (request.getEmoji() != null) goal.setEmoji(request.getEmoji());
        if (request.getDescription() != null) goal.setDescription(request.getDescription());
        if (request.getTargetAmount() != null) goal.setTargetAmount(request.getTargetAmount());
        if (request.getInitialAmount() != null) goal.setInitialAmount(request.getInitialAmount());
        goal.setUpdatedAt(Instant.now());

        return mapToResponse(goalRepository.save(goal));
    }

    @Override
    public void deleteGoal(UUID environmentId, UUID goalId, User user) {
        requireMemberAccess(environmentId, user.getId());
        Goal goal = goalRepository.findById(goalId)
                .filter(g -> g.getEnvironment().getId().equals(environmentId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Goal not found"));
        goalRepository.delete(goal);
    }

    private void requireMemberAccess(UUID environmentId, UUID userId) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private GoalResponse mapToResponse(Goal goal) {
        return GoalResponse.builder()
                .id(goal.getId())
                .name(goal.getName())
                .emoji(goal.getEmoji())
                .description(goal.getDescription())
                .targetAmount(goal.getTargetAmount())
                .initialAmount(goal.getInitialAmount())
                .createdAt(goal.getCreatedAt())
                .updatedAt(goal.getUpdatedAt())
                .build();
    }
}
