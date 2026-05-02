import api from './client';

export interface ApiTagResponse {
  id: string;
  label: string;
  color?: string | null;
  dotColor?: string | null;
  hex?: string | null;
}

export interface CreateTagPayload {
  label: string;
  color?: string;
  dotColor?: string;
  hex?: string;
}

export interface UpdateTagPayload {
  label?: string;
  color?: string;
  dotColor?: string;
  hex?: string;
}

export async function listTags(environmentId: string): Promise<ApiTagResponse[]> {
  const response = await api.get<ApiTagResponse[]>(`/api/v1/environments/${environmentId}/tags`);
  return response.data;
}

export async function createTag(environmentId: string, payload: CreateTagPayload): Promise<ApiTagResponse> {
  const response = await api.post<ApiTagResponse>(`/api/v1/environments/${environmentId}/tags`, payload);
  return response.data;
}

export async function updateTag(environmentId: string, tagId: string, payload: UpdateTagPayload): Promise<ApiTagResponse> {
  const response = await api.put<ApiTagResponse>(`/api/v1/environments/${environmentId}/tags/${tagId}`, payload);
  return response.data;
}

export async function deleteTag(environmentId: string, tagId: string): Promise<void> {
  await api.delete(`/api/v1/environments/${environmentId}/tags/${tagId}`);
}
