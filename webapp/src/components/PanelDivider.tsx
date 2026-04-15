export default function PanelDivider() {
  return (
    <div className="flex-shrink-0 w-px relative flex justify-center self-stretch bg-white/[0.04] z-50 group cursor-col-resize hover:bg-[#5b96f1]/50 transition-colors">
      {/* High-fidelity interaction handle (Google Transition Style) */}
      <div className="absolute top-1/2 -translate-y-1/2 w-1.5 h-16 bg-[#1e293b] rounded-full flex items-center justify-center border border-white/5 shadow-2xl transition-all group-hover:bg-[#5b96f1] group-hover:h-20 group-hover:w-2">
         {/* Internal texture dots for tactile feel */}
         <div className="flex flex-col gap-1">
            <div className="w-0.5 h-0.5 rounded-full bg-white/20" />
            <div className="w-0.5 h-0.5 rounded-full bg-white/20" />
            <div className="w-0.5 h-0.5 rounded-full bg-white/20" />
         </div>
      </div>
    </div>
  );
}
