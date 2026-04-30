import { useState, useEffect } from 'react';
import { useCurrency } from '../../hooks/useCurrency';

const PAGES = [
  [
      { id: '1-1', m: "Peloton", c: "HEALTH", i: "💪", a: 39.99, t: "health" },
      { id: '1-2', m: "Walmart+", c: "GROCERIES", i: "🥑", a: 12.95, t: "groceries" },
      { id: '1-3', m: "Notion", c: "SUBSCRIPTIONS", i: "💳", a: 5.0, t: "subs" },
      { id: '1-4', m: "Target", c: "SHOPS", i: "🛍️", a: 73.12, t: "shops" },
      { id: '1-5', m: "Car repair", c: "CAR", i: "🚗", a: 254.75, t: "car" }
  ],
  [
      { id: '2-1', m: "Starbucks", c: "COFFEE", i: "☕", a: 19.99, t: "coffee" },
      { id: '2-2', m: "Jacobin", c: "SUBSCRIPTIONS", i: "💳", a: 29.95, t: "subs" },
      { id: '2-3', m: "Apple TV", c: "ENTERTAINMENT", i: "🍿", a: 12.99, t: "subs" },
      { id: '2-4', m: "Lemonade", c: "INSURANCE", i: "☂️", a: 73.12, t: "health" },
      { id: '2-5', m: "Lyft", c: "TRAVEL", i: "🚙", a: 21.35, t: "car" }
  ]
];

const txTagStyles: Record<string, string> = {
  health: "bg-cat-health/15 text-cat-health",
  groceries: "bg-cat-groceries/15 text-cat-groceries",
  subs: "bg-cat-subs/15 text-cat-subs",
  shops: "bg-cat-shops/15 text-cat-shops",
  car: "bg-cat-car/15 text-cat-car",
  travel: "bg-cat-travel/15 text-cat-travel",
  coffee: "bg-cat-coffee/15 text-cat-coffee",
};

export default function TransactionsReviewWidget() {
  const [currentPage, setCurrentPage] = useState(0);
  const { fmt } = useCurrency();

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentPage(prev => (prev + 1) % PAGES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const data = PAGES[currentPage];

  return (
    <div className="flex flex-col gap-1.5 font-manrope">
      <div className="text-[10px] font-extrabold text-[#486e9e] opacity-70 uppercase tracking-[2px] mb-4">
        Today
      </div>

      <div className="flex flex-col gap-1">
        {data.map((item, index) => (
          <div 
            key={`${item.id}-row`} 
            className="group flex items-center px-5 py-4 rounded-2xl bg-white/[0.02] border border-transparent hover:bg-white/[0.04] hover:border-white/5 transition-all cursor-pointer"
          >
            <div className="flex-1 flex items-center min-w-0 pr-4">
              <div className="w-9 h-9 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center mr-4 text-[14px] font-bold text-white/50 group-hover:text-white transition-all">
                {item.m.charAt(0)}
              </div>
              <span className="text-[15px] font-bold text-white truncate">{item.m}</span>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="w-36 flex justify-end">
                <div 
                  key={`tag-${currentPage}-${index}`} 
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-[0.5px] border border-white/5 animate-in fade-in slide-in-from-right-4 duration-500 shadow-sm ${txTagStyles[item.t] || 'bg-white/5 text-[#486e9e]'} truncate max-w-full`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <span className="text-[12px]">{item.i}</span>
                  <span className="truncate">{item.c}</span>
                </div>
              </div>
              <span className="text-[16px] font-extrabold text-white tabular-nums w-24 text-right">{fmt(item.a)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
