/**
 * VixuzUnreviewedDot — pulsing blue dot shown next to unreviewed transactions.
 *
 * Design rules (design_rules.md §3):
 *   w-1.5 h-1.5 rounded-full bg-[#007aff]
 *   shadow-[0_0_8px_rgba(0,122,255,0.6)]
 *   animate-pulse
 */

export default function VixuzUnreviewedDot() {
  return (
    <div
      className="w-1.5 h-1.5 rounded-full bg-[#007aff] shadow-[0_0_8px_rgba(0,122,255,0.6)] animate-pulse"
      title="Unreviewed"
      aria-label="Unreviewed transaction"
    />
  );
}
