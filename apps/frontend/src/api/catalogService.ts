import api from './client';

/** Platform admins only: locks (true) or unlocks (false) a store's badge, colours and logo for users. */
export async function verifyStore(storeId: string, verified: boolean): Promise<{ id: string; verified: boolean }> {
  const response = await api.put(`/api/v1/admin/stores/${storeId}/verification`, { verified });
  return response.data;
}

/** Platform admins only: locks (true) or unlocks (false) a bank's badge and logo for users. */
export async function verifyBank(bankId: string, verified: boolean): Promise<{ id: string; verified: boolean }> {
  const response = await api.put(`/api/v1/admin/banks/${bankId}/verification`, { verified });
  return response.data;
}
