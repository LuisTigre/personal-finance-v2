package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.web.dto.CreateGoalRequest;
import com.tigtech.persfinance.web.dto.GoalResponse;
import com.tigtech.persfinance.web.dto.UpdateGoalRequest;

import java.util.List;
import java.util.UUID;

public interface GoalService {
    List<GoalResponse> listGoals(UUID environmentId, User user);
    GoalResponse createGoal(UUID environmentId, User user, CreateGoalRequest request);
    GoalResponse updateGoal(UUID environmentId, UUID goalId, User user, UpdateGoalRequest request);
    void deleteGoal(UUID environmentId, UUID goalId, User user);
}
