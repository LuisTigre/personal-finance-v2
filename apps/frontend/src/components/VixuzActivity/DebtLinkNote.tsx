import { useEffect, useState } from 'react';
import { fetchAccounts } from '../../api/accountService';
import { useEnvironment } from '../../contexts/EnvironmentContext';

/**
 * Says what a linked transaction did, in the past tense: "Paid back — taken off Laura's debt".
 * Whether the account is a debt or money owed to you decides the words, so it is looked up.
 */
export default function DebtLinkNote({ debtId, name, side }: { debtId: string; name?: string; side: 'pay' | 'borrow' }) {
  const { currentEnvironmentId } = useEnvironment();
  const [owedToMe, setOwedToMe] = useState<boolean | null>(null);

  useEffect(() => {
    if (!currentEnvironmentId) return;
    let alive = true;
    fetchAccounts(currentEnvironmentId)
      .then((all) => { if (alive) setOwedToMe(all.find((a) => a.id === debtId)?.accountCategory === 'RECEIVABLES'); })
      .catch(() => {});
    return () => { alive = false; };
  }, [currentEnvironmentId, debtId]);

  const account = name || 'this account';
  const what = owedToMe === null ? null
    : owedToMe
      ? (side === 'pay' ? `Lent — added to ${account}.` : `Paid back — taken off ${account}.`)
      : (side === 'pay' ? `Paid back — taken off ${account}.` : `Borrowed — added to ${account}.`);
  return (
    <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-dim)' }}>
      {what ? `${what} ` : ''}Not counted as {side === 'pay' ? 'spending' : 'income'}.
    </div>
  );
}
