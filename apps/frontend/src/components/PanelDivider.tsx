export default function PanelDivider({ className }: { className?: string }) {
  return (
    <div className={`flex-shrink-0 w-px self-stretch bg-white/[0.04] z-50 transition-colors ${className || ''}`} />
  );
}
