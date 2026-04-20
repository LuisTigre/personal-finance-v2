import React from 'react';
import { useRules } from '../contexts/RulesContext';
import { useTransactions } from '../contexts/TransactionsContext';

export default function Automation() {
  const { rules, removeRule } = useRules();
  const { reapplyRules } = useTransactions();

  return (
    <div className="flex-1 flex flex-col overflow-hidden font-manrope bg-[#010810] text-white">
      {/* ── Header ── */}
      <header className="flex-shrink-0 px-8 py-6 border-b border-white/[0.05] flex items-center justify-between bg-[#020914]/50">
        <div>
          <h1 className="text-[24px] font-extrabold tracking-tight">Command Center</h1>
          <p className="text-[13px] font-bold text-[#486e9e] mt-1">Manage recursive rules and name pattern automations</p>
        </div>
        <button 
          onClick={() => {
            reapplyRules();
            // In a real app, we'd show a success toast here
          }}
          className="flex items-center gap-2 px-6 h-11 rounded-2xl bg-[#5b96f1] text-white text-[13px] font-extrabold uppercase tracking-[1px] shadow-[0_4px_12px_rgba(91,150,241,0.25)] hover:bg-[#6da2f3] hover:-translate-y-0.5 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">auto_fix_high</span>
          Apply to All Historical
        </button>
      </header>

      {/* ── Rules List ── */}
      <div className="flex-1 overflow-y-auto px-8 py-8">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-[17px] font-extrabold flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-center text-[#5b96f1]">
                {rules.length}
              </span>
              Active Rules
            </h2>
          </div>

          <div className="grid gap-3">
            {rules.map((rule) => (
              <div 
                key={rule.id}
                className="group flex items-center justify-between p-5 bg-white/[0.02] border border-white/[0.05] rounded-3xl hover:bg-white/[0.03] hover:border-[#5b96f1]/20 transition-all duration-300"
              >
                <div className="flex items-center gap-6">
                  {/* Icon Indicator */}
                  <div className="w-12 h-12 rounded-2xl bg-[#5b96f1]/10 flex items-center justify-center text-[#5b96f1]">
                    <span className="material-symbols-outlined text-[24px]">
                      {rule.isRegex ? 'regular_expression' : 'storefront'}
                    </span>
                  </div>

                  {/* Rule Details */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-extrabold text-white">{rule.pattern}</span>
                      {rule.isRegex && <span className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] font-bold text-[#486e9e] border border-white/5 uppercase">Regex</span>}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                       {rule.frequency && (
                        <div className="px-2 py-0.5 rounded bg-[#5b96f1]/10 text-[9px] font-extrabold text-[#5b96f1] border border-[#5b96f1]/20 uppercase tracking-[0.5px] flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">event_repeat</span>
                          {rule.frequency.replace('-', ' ')}
                        </div>
                      )}
                      {(rule.amountRange || rule.exactAmount) && (
                        <div className="px-2 py-0.5 rounded bg-orange-500/10 text-[9px] font-extrabold text-orange-500 border border-orange-500/20 uppercase tracking-[0.5px] flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">payments</span>
                          {rule.exactAmount ? `$${rule.exactAmount}` : `$${rule.amountRange?.min.toFixed(0)}-$${rule.amountRange?.max.toFixed(0)}`}
                        </div>
                      )}
                      <div className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-[0.5px] border flex items-center gap-1 ${
                        rule.autoReviewType === 'always' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 
                        rule.autoReviewType === 'exact' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 
                        'bg-white/5 text-[#4e617d] border-white/10'
                      }`}>
                        <span className="material-symbols-outlined text-[12px]">
                          {rule.autoReviewType === 'never' ? 'visibility' : rule.autoReviewType === 'exact' ? 'rule' : 'check_circle'}
                        </span>
                        {rule.autoReviewType === 'exact' ? 'Exact Match' : rule.autoReviewType} review
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => removeRule(rule.id)}
                    className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center"
                    title="Delete Rule"
                  >
                    <span className="material-symbols-outlined text-[20px]">delete</span>
                  </button>
                </div>
              </div>
            ))}

            {rules.length === 0 && (
              <div className="py-24 text-center rounded-[32px] border-2 border-dashed border-white/5 bg-white/[0.01]">
                <div className="w-16 h-16 rounded-3xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] mx-auto mb-6">
                  <span className="material-symbols-outlined text-[32px]">automation</span>
                </div>
                <h3 className="text-[17px] font-extrabold text-[#8a94a6]">No Automation Rules Yet</h3>
                <p className="text-[13px] font-bold text-[#486e9e] mt-1 max-w-xs mx-auto">Create rules directly from the transaction detail sidebar to automate your finances.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
