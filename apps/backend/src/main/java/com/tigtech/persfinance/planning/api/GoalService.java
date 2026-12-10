package com.tigtech.persfinance.planning.api;

import com.tigtech.persfinance.identity.domain.User;

import java.util.List;
import java.util.UUID;

public interface GoalService {
    List<GoalResponse> listGoals(UUID environmentId, User user);
    GoalResponse createGoal(UUID environmentId, User user, CreateGoalRequest request);
    GoalResponse updateGoal(UUID environmentId, UUID goalId, User user, UpdateGoalRequest request);
    void deleteGoal(UUID environmentId, UUID goalId, User user);
}
