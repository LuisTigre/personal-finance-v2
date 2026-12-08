/**
 * VixuzDateHeader — sticky date group header for the transaction list.
 *
 * Design rules (design_rules.md §3):
 *   bg: #010810 at 90% opacity with backdrop blur
 *   text: uppercase, 9px, tracking-[2px], white/40
 *   position: sticky top-0, z-10
 *   no border, no shadow
 */

interface VixuzDateHeaderProps {
  label: string;
}

export default function VixuzDateHeader({ label }: VixuzDateHeaderProps) {
  return (
    <div className="sticky top-0 z-10 px-4 py-1.5 bg-[#010810]/90 backdrop-blur-md">
      <span className="text-[9px] font-extrabold uppercase tracking-[2px] text-white/40 font-manrope">
        {label}
      </span>
    </div>
  );
}
