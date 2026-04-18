import { useState } from 'react';
import { CATEGORIES } from './TransactionRow';

interface TransactionFormProps {
  onSave: (data: any) => void;
  onCancel: () => void;
}

export default function TransactionForm({ onSave, onCancel }: TransactionFormProps) {
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [isIncome, setIsIncome] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [account, setAccount] = useState('Freedom Unlimited®');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      merchant,
      amount: `$${amount}`,
      date,
      category: category.label,
      categoryEmoji: category.emoji,
      categoryClass: category.cls,
      income: isIncome,
      account
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {/* Merchant Input */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Merchant</label>
          <input 
            type="text"
            required
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Apple Store"
            className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all"
          />
        </div>

        {/* Amount & Type */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Amount</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">$</span>
              <input 
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Type</label>
            <div className="flex bg-white/[0.03] border border-white/10 rounded-xl p-1 h-[50px]">
              <button 
                type="button"
                onClick={() => setIsIncome(false)}
                className={`flex-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all ${!isIncome ? 'bg-white/10 text-white' : 'text-[#486e9e] hover:text-white'}`}
              >
                Expense
              </button>
              <button 
                type="button"
                onClick={() => setIsIncome(true)}
                className={`flex-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all ${isIncome ? 'bg-[#22c55e] text-black' : 'text-[#486e9e] hover:text-white'}`}
              >
                Income
              </button>
            </div>
          </div>
        </div>

        {/* Date & Account */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Date</label>
            <input 
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#5b96f1] transition-all [color-scheme:dark]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Account</label>
            <select 
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#5b96f1] transition-all appearance-none outline-none"
            >
              <option value="Freedom Unlimited®">Chase Freedom</option>
              <option value="SoFi Checking">SoFi Checking</option>
              <option value="AMEX Gold Card">AMEX Gold</option>
            </select>
          </div>
        </div>

        {/* Category Picker (Simplified for Form) */}
        <div className="space-y-1.5 pt-2">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Category</label>
          <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto no-scrollbar p-1">
            {CATEGORIES.map(c => (
              <button
                key={c.label}
                type="button"
                onClick={() => setCategory(c)}
                className={`flex items-center gap-1.5 px-2 py-2 rounded-lg border transition-all ${category.label === c.label ? 'bg-white/10 border-[#5b96f1] text-white' : 'bg-transparent border-white/5 text-[#486e9e] hover:bg-white/5'}`}
              >
                <span className="text-[14px]">{c.emoji}</span>
                <span className="text-[9px] font-extrabold truncate uppercase">{c.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-4 flex gap-3">
        <button 
          type="button"
          onClick={onCancel}
          className="flex-1 py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
        >
          Cancel
        </button>
        <button 
          type="submit"
          className="flex-2 py-4 px-8 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all"
        >
          Add Transaction
        </button>
      </div>
    </form>
  );
}
