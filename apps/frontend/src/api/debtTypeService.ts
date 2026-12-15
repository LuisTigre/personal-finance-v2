import api from './client';

/** A kind of debt (Personal, Mortgage, ...), used to group debt accounts. */
export interface DebtType {
  id: string;
  name: string;
  emoji?: string | null;
  sortOrder: number;
  /** How many debt accounts use it. */
  accountCount: number;
}

export interface DebtTypeInput {
  name: string;
  emoji?: string | null;
  sortOrder?: number;
}

const base = (environmentId: string) => `/api/v1/environments/${environmentId}/debt-types`;

export async function listDebtTypes(environmentId: string): Promise<DebtType[]> {
  const response = await api.get<DebtType[]>(base(environmentId));
  return response.data;
}

export async function createDebtType(environmentId: string, input: DebtTypeInput): Promise<DebtType> {
  const response = await api.post<DebtType>(base(environmentId), input);
  return response.data;
}

export async function updateDebtType(environmentId: string, id: string, input: DebtTypeInput): Promise<DebtType> {
  const response = await api.put<DebtType>(`${base(environmentId)}/${id}`, input);
  return response.data;
}

/** Deletes a type; its debts stay, without a type. */
export async function deleteDebtType(environmentId: string, id: string): Promise<void> {
  await api.delete(`${base(environmentId)}/${id}`);
}

/** "🤝 Personal", or just the name when there is no emoji. */
export function debtTypeLabel(type: { name: string; emoji?: string | null }): string {
  return type.emoji ? `${type.emoji} ${type.name}` : type.name;
}
