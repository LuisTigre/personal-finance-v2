import api from './client';

export interface DeleteAccountResult {
  result: 'deleted' | 'deactivated';
  message: string;
}

export async function deleteMyAccount(): Promise<DeleteAccountResult> {
  const res = await api.delete('/api/me');
  return res.data;
}
