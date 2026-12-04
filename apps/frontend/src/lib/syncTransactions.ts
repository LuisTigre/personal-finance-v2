import { createTransaction, listTransactions } from '../api/transactionService';
import { listPendingTransactions, removePendingTransaction } from './pendingTransactionRegistry';

export type SyncStatus = {
  remoteCount: number;
  confirmedCount: number;
  uploaded: number;
  pending: number;
};

/**
 * Pulls the server list, uploads anything still stored on this browser,
 * then reads the server again to confirm what remains pending.
 */
export async function syncTransactions(environmentId: string): Promise<SyncStatus> {
  const remote = await listTransactions(environmentId);

  let uploaded = 0;
  for (const entry of listPendingTransactions(environmentId)) {
    try {
      await createTransaction(environmentId, entry.payload);
      removePendingTransaction(entry.id);
      uploaded += 1;
    } catch (uploadError) {
      console.error('Pending transaction stayed local:', entry.id, uploadError);
    }
  }

  const confirmed = await listTransactions(environmentId);
  return {
    remoteCount: remote.items.length,
    confirmedCount: confirmed.items.length,
    uploaded,
    pending: listPendingTransactions(environmentId).length,
  };
}
