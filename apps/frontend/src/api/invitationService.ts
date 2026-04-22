import api from './client';

export interface WorkspaceInvitation {
  id: string;
  invitedEmail: string;
  invitedByName: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED';
  role: 'READ' | 'WRITE' | 'ADMIN';
  createdAt: string;
  expiresAt: string;
}

export interface PendingInvitation {
  token: string;
  workspaceId: string;
  workspaceName: string;
  workspaceType: string;
  invitedByName: string;
  role: string;
  createdAt: string;
  expiresAt: string;
}

export async function inviteToWorkspace(
  environmentId: string,
  email: string,
  role: 'READ' | 'WRITE' | 'ADMIN' = 'WRITE'
): Promise<WorkspaceInvitation> {
  const res = await api.post(`/api/v1/environments/${environmentId}/invitations`, { email, role });
  return res.data;
}

export async function listWorkspaceInvitations(environmentId: string): Promise<WorkspaceInvitation[]> {
  const res = await api.get(`/api/v1/environments/${environmentId}/invitations`);
  return res.data;
}

export async function revokeWorkspaceInvitation(environmentId: string, invitationId: string): Promise<void> {
  await api.delete(`/api/v1/environments/${environmentId}/invitations/${invitationId}`);
}

export async function getMyInvitations(): Promise<PendingInvitation[]> {
  const res = await api.get('/api/v1/my/invitations');
  return res.data;
}

export async function acceptInvitation(token: string): Promise<void> {
  await api.post(`/api/v1/my/invitations/${token}/accept`);
}

export async function declineInvitation(token: string): Promise<void> {
  await api.post(`/api/v1/my/invitations/${token}/decline`);
}
