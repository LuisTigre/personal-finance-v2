import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { scanReceipt, type ReceiptAiDraftResponse } from '../api/receiptService';
import { useEnvironment } from './EnvironmentContext';

export type BackgroundReceiptScanStatus = 'idle' | 'processing' | 'done' | 'error';

export type BackgroundReceiptScanState = {
  status: BackgroundReceiptScanStatus;
  fileName?: string;
  draft?: ReceiptAiDraftResponse;
  defaultAccountId?: string;
  error?: string;
};

type Notification = {
  message: string;
  actionLabel?: string;
  // Optional: navigate target when clicking the notification action.
  navigateTo?: string;
};

type BackgroundReceiptScanContextValue = {
  state: BackgroundReceiptScanState;
  start: (file: File, accountId: string) => void;
  reset: () => void;
  notifyMinimized: () => void;
  /** True while a receipt form is on screen: it shows the scan itself, so the toast steps aside. */
  formOpen: boolean;
  /** The receipt form reports when it opens and closes. */
  setFormOpen: (open: boolean) => void;
  // Per-event listener for notifications (toast). Returns an unsubscribe.
  subscribeNotifications: (listener: (notification: Notification) => void) => () => void;
};

const BackgroundReceiptScanContext = createContext<BackgroundReceiptScanContextValue | undefined>(undefined);

export function BackgroundReceiptScanProvider({ children }: { children: ReactNode }) {
  const { currentEnvironmentId } = useEnvironment();
  const [state, setState] = useState<BackgroundReceiptScanState>({ status: 'idle' });
  const [formOpen, setFormOpen] = useState(false);
  const [listeners] = useState<Set<(n: Notification) => void>>(() => new Set());

  const emit = useCallback((notification: Notification) => {
    listeners.forEach((l) => {
      try {
        l(notification);
      } catch {
        // ignore listener failures
      }
    });
  }, [listeners]);

  const start = useCallback((file: File, accountId: string) => {
    if (!currentEnvironmentId) {
      return;
    }

    setState({
      status: 'processing',
      fileName: file.name,
      defaultAccountId: accountId,
    });

    void (async () => {
      try {
        const draft = await scanReceipt(currentEnvironmentId, file);
        setState({
          status: 'done',
          fileName: file.name,
          draft,
          defaultAccountId: accountId,
        });
        emit({
          message: `Receipt "${file.name}" is ready for review.`,
          actionLabel: 'Review',
          navigateTo: '/transactions',
        });
      } catch (scanError) {
        const apiMessage = (scanError as { response?: { data?: { message?: string } } })?.response?.data?.message;
        const errorMessage = apiMessage || 'Receipt background processing failed.';
        setState({
          status: 'error',
          fileName: file.name,
          defaultAccountId: accountId,
          error: errorMessage,
        });
        emit({
          message: errorMessage,
          actionLabel: 'Open',
          navigateTo: '/transactions',
        });
      }
    })();
  }, [currentEnvironmentId, emit]);

  const reset = useCallback(() => {
    setState({ status: 'idle' });
  }, []);

  const notifyMinimized = useCallback(() => {
    const fileName = state.fileName;
    emit({
      message: fileName
        ? `Receipt "${fileName}" is processing in background.`
        : 'Receipt is processing in background.',
      actionLabel: 'Open',
      navigateTo: '/transactions',
    });
  }, [emit, state.fileName]);

  const subscribeNotifications = useCallback((listener: (notification: Notification) => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [listeners]);

  const value = useMemo<BackgroundReceiptScanContextValue>(() => ({
    state,
    start,
    reset,
    notifyMinimized,
    formOpen,
    setFormOpen,
    subscribeNotifications,
  }), [state, start, reset, notifyMinimized, formOpen, subscribeNotifications]);

  return (
    <BackgroundReceiptScanContext.Provider value={value}>
      {children}
    </BackgroundReceiptScanContext.Provider>
  );
}

export function useBackgroundReceiptScan(): BackgroundReceiptScanContextValue {
  const ctx = useContext(BackgroundReceiptScanContext);
  if (!ctx) {
    throw new Error('useBackgroundReceiptScan must be used within a BackgroundReceiptScanProvider');
  }
  return ctx;
}
