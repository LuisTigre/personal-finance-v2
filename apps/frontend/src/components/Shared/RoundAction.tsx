import type { ReactNode } from 'react';

/**
 * Round 30px icon button, the same look as the transaction detail sheet's
 * actions (.sheet-action). Use it for every detail action in the app.
 */
export default function RoundAction({ label, onClick, danger = false, active = false, children }: {
  label: string;
  onClick?: () => void;
  danger?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`w-[30px] h-[30px] shrink-0 rounded-full flex items-center justify-center transition-colors ${
        active
          ? 'bg-[#5b96f1]/15 text-[#5b96f1] hover:bg-[#5b96f1]/25'
          : danger
            ? 'bg-[#21262d] text-[#7d8590] hover:bg-[#30363d] hover:text-red-400'
            : 'bg-[#21262d] text-[#7d8590] hover:bg-[#30363d] hover:text-[#e6edf3]'
      }`}
    >
      {children}
    </button>
  );
}

/** Material symbol sized for a RoundAction. */
export function RoundIcon({ name }: { name: string }) {
  return <span className="material-symbols-outlined text-[16px] leading-none">{name}</span>;
}
