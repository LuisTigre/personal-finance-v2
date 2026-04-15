import React, { useState, useEffect } from 'react';

const PAGES = [
  [
      { id: '1-1', m: "Peloton", c: "HEALTH", i: "💪", a: "$39.99", t: "health" },
      { id: '1-2', m: "Walmart+", c: "GROCERIES", i: "🥑", a: "$12.95", t: "groceries" },
      { id: '1-3', m: "Notion", c: "SUBSCRIPTIONS", i: "💳", a: "$5.00", t: "subs" },
      { id: '1-4', m: "Target", c: "SHOPS", i: "🛍️", a: "$73.12", t: "shops" },
      { id: '1-5', m: "Car repair", c: "CAR", i: "🚗", a: "$254.75", t: "car" }
  ],
  [
      { id: '2-1', m: "Starbucks", c: "COFFEE", i: "☕", a: "$19.99", t: "coffee" },
      { id: '2-2', m: "Jacobin", c: "SUBSCRIPTIONS", i: "💳", a: "$29.95", t: "subs" },
      { id: '2-3', m: "Apple TV", c: "ENTERTAINMENT", i: "🍿", a: "$12.99", t: "shops" },
      { id: '2-4', m: "Lemonade", c: "INSURANCE", i: "☂️", a: "$73.12", t: "travel" },
      { id: '2-5', m: "Lyft", c: "TRAVEL", i: "🚙", a: "$21.35", t: "car" }
  ]
];

const tagStyles: Record<string, string> = {
  health: "text-cat-health bg-cat-health/15",
  groceries: "text-cat-groceries bg-cat-groceries/15",
  subs: "text-cat-subs bg-cat-subs/15",
  shops: "text-cat-shops bg-cat-shops/15",
  car: "text-cat-car bg-cat-car/15",
  travel: "text-cat-travel bg-cat-travel/15",
  coffee: "text-cat-coffee bg-cat-coffee/15",
};

export default function TransactionsReviewWidget() {
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentPage(prev => (prev + 1) % PAGES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const data = PAGES[currentPage];

  return (
    <div 
      className="card-bg rounded-2xl p-6 relative flex flex-col h-full font-manrope" 
      style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden', willChange: 'transform' }}
    >
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-medium text-text-main m-0">Transactions to review</h2>
        <div className="text-sm text-text-dimmed hover:text-text-main flex items-center transition-colors cursor-pointer">
          View all <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
        </div>
      </div>
      
      <div className="text-xs font-bold text-text-dimmed opacity-70 uppercase tracking-widest mb-3">
        TODAY
      </div>

      <div className="flex flex-col gap-1 flex-1">
        {data.map((item, index) => (
          <div key={`${item.id}-row`} className="flex items-center py-3 px-4 hover:bg-slate-800/50 rounded-xl transition-all cursor-pointer group -mx-4">
            <div className="flex-1 flex items-center">
              <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center mr-3 text-xs text-text-dimmed font-bold">
                {item.id.startsWith('1') ? 'R' : 'S'}
              </div>
              <span className="text-sm font-medium text-text-main">{item.m}</span>
            </div>
            
            <div className="flex items-center space-x-4">
              <div 
                key={`tag-${currentPage}-${index}`} 
                className={`slide-in category-tag border flex items-center opacity-0 ${tagStyles[item.t] || 'bg-slate-900/30 text-text-dimmed border-slate-800'}`}
                style={{ animationDelay: `${index * 0.04}s` }}
              >
                <span className="mr-1.5">{item.i}</span>
                <span>{item.c}</span>
              </div>
              <span className="text-sm font-semibold text-text-main">{item.a}</span>
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-8 flex justify-center">
        <button className="bg-slate-900 hover:bg-slate-800 text-text-main text-sm font-semibold py-2 px-6 rounded-lg border border-slate-700 flex items-center transition-all">
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
          Mark all as reviewed
        </button>
      </div>
    </div>
  );
}
