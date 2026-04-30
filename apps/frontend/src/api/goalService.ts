import api from './client';

const API_BASE = '/api/v1';

export interface GoalResponse {
  id: string;
  name: string;
  emoji?: string;
  description?: string;
  targetAmount: number;
  initialAmount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateGoalRequest {
  name: string;
  emoji?: string;
  description?: string;
  targetAmount: number;
  initialAmount?: number;
}

export interface UpdateGoalRequest {
  name?: string;
  emoji?: string;
  description?: string;
  targetAmount?: number;
  initialAmount?: number;
}

export async function listGoals(environmentId: string): Promise<GoalResponse[]> {
  const response = await api.get<GoalResponse[]>(`${API_BASE}/environments/${environmentId}/goals`);
  return response.data;
}

export async function createGoal(environmentId: string, request: CreateGoalRequest): Promise<GoalResponse> {
  const response = await api.post<GoalResponse>(`${API_BASE}/environments/${environmentId}/goals`, request);
  return response.data;
}

export async function updateGoal(environmentId: string, goalId: string, request: UpdateGoalRequest): Promise<GoalResponse> {
  const response = await api.put<GoalResponse>(`${API_BASE}/environments/${environmentId}/goals/${goalId}`, request);
  return response.data;
}

export async function deleteGoal(environmentId: string, goalId: string): Promise<void> {
  await api.delete(`${API_BASE}/environments/${environmentId}/goals/${goalId}`);
}
