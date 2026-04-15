import { useEffect, useRef } from 'react';
import TransactionsReviewWidget from '../components/TransactionsReviewWidget';

export default function Dashboard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function drawChart() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * devicePixelRatio;
      canvas.height = rect.height * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);

      const width = rect.width;
      const height = rect.height;

      // Draw dashed reference line
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.moveTo(0, height * 0.7);
      ctx.lineTo(width, height * 0.4);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw actual spending path
      const points = [
        [0, 0.85], [0.15, 0.8], [0.2, 0.7], [0.3, 0.82], [0.35, 0.72],
        [0.45, 0.75], [0.55, 0.65], [0.65, 0.8], [0.75, 0.6], [0.8, 0.65],
        [0.9, 0.4], [1, 0.42]
      ];

      ctx.beginPath();
      ctx.moveTo(0, points[0][1] * height);

      // Gradient for line
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, '#f97316'); // Orange
      gradient.addColorStop(0.3, '#f97316');
      gradient.addColorStop(0.6, '#22c55e'); // Green
      gradient.addColorStop(1, '#22c55e');

      for (let i = 1; i < points.length; i++) {
        const x = points[i][0] * width;
        const y = points[i][1] * height;
        ctx.lineTo(x, y);
      }

      ctx.strokeStyle = gradient;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // Draw end point
      const lastX = points[points.length - 1][0] * width;
      const lastY = points[points.length - 1][1] * height;
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    drawChart();
    window.addEventListener('resize', drawChart);
    return () => window.removeEventListener('resize', drawChart);
  }, []);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-12 gap-6">
        
        {/* BEGIN: MonthlySpendingCard */}
        <div className="col-span-12 lg:col-span-7 card-bg rounded-2xl p-6 relative overflow-hidden font-manrope">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-medium text-text-main">Monthly spending</h2>
            <a className="text-sm text-text-dimmed hover:text-text-main flex items-center transition-colors" href="#">
              Transactions <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
            </a>
          </div>
          <div className="text-center mt-4">
            <div className="text-4xl font-bold text-text-main">$1,000 spent</div>
            <div className="text-sm text-text-dimmed">$500 spent last month</div>
          </div>
          {/* Line Chart Simulation */}
          <div className="mt-8 h-48 relative" data-purpose="spending-chart">
            <canvas ref={canvasRef} className="w-full h-full" id="spendingChart"></canvas>
            <div className="absolute bottom-16 right-4 bg-green-900/40 text-green-400 text-xs font-bold py-1 px-3 rounded-md border border-green-800">
              $100 under
            </div>
          </div>
        </div>

        {/* BEGIN: NetWorthCard */}
        <div className="col-span-12 lg:col-span-5 card-bg rounded-2xl p-6 font-manrope">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-lg font-medium text-text-main">Net worth</h2>
            <a className="text-sm text-text-dimmed hover:text-text-main flex items-center transition-colors" href="#">
              Accounts <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
            </a>
          </div>
          <div className="grid grid-cols-2 gap-8 mb-10">
            <div>
              <div className="flex items-center text-xs text-text-dimmed font-medium mb-1 uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-blue-500 mr-2"></span> Assets
              </div>
              <div className="text-3xl font-bold text-text-main">$100,000</div>
              <div className="mt-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-900/30 text-green-400">
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" clipRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z"></path></svg>
                32%
              </div>
            </div>
            <div>
              <div className="flex items-center text-xs text-text-dimmed font-medium mb-1 uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-orange-400 mr-2"></span> Debts
              </div>
              <div className="text-3xl font-bold text-text-main">$5,000</div>
              <div className="mt-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-900/30 text-red-400">
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" clipRule="evenodd" d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z"></path></svg>
                16%
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div className="relative pt-1">
              <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-[#1e293b]">
                <div className="shadow-none flex flex-col text-center whitespace-nowrap text-text-main justify-center bg-blue-500" style={{ width: '100%' }}></div>
                <div className="absolute -right-1 top-0 w-2 h-2 rounded-full border-2 border-white bg-blue-500"></div>
              </div>
            </div>
            <div className="relative pt-1">
              <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-[#1e293b]">
                <div className="shadow-none flex flex-col text-center whitespace-nowrap text-text-main justify-center bg-orange-500" style={{ width: '100%' }}></div>
                <div className="absolute -right-1 top-0 w-2 h-2 rounded-full border-2 border-white bg-orange-500"></div>
              </div>
            </div>
          </div>
          {/* Time Selector */}
          <div className="mt-12 flex justify-center space-x-6 text-xs font-medium text-text-dimmed">
            <button className="hover:text-text-main transition-colors">1W</button>
            <button className="hover:text-text-main transition-colors">1M</button>
            <button className="hover:text-text-main transition-colors">3M</button>
            <button className="px-2 py-1 bg-slate-800 rounded text-text-main">YTD</button>
            <button className="hover:text-text-main transition-colors">1Y</button>
            <button className="hover:text-text-main transition-colors">ALL</button>
          </div>
        </div>

        {/* BEGIN: TransactionsReview */}
        <div className="col-span-12 lg:col-span-7 flex flex-col h-full">
           <TransactionsReviewWidget />
        </div>

        {/* BEGIN: TopCategories */}
        <div className="col-span-12 lg:col-span-5 flex flex-col font-manrope space-y-6">
          <div className="card-bg rounded-2xl p-6 flex-1">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-medium text-text-main">Top categories</h2>
              <a className="text-sm text-text-dimmed hover:text-text-main flex items-center transition-colors" href="#">
                Categories <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
              </a>
            </div>
            <div className="space-y-4">
              
              {/* Food & Drink */}
              <div className="flex flex-col">
                <div className="flex justify-between items-center text-sm mb-2">
                  <div className="flex items-center">
                    <button className="mr-2 text-text-dimmed"><svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"></path></svg></button>
                    <span className="w-5 h-5 flex items-center justify-center rounded bg-purple-600/20 text-purple-400 text-[10px] mr-2">2</span>
                    <span className="text-text-dimmed">Food &amp; Drink</span>
                    <span className="ml-4 font-semibold text-text-main">$368</span>
                  </div>
                  <span className="text-text-dimmed">$500</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2">
                  <div className="bg-orange-500 h-2 rounded-full" style={{ width: '73.6%' }}></div>
                </div>
              </div>

              {/* Necessities */}
              <div className="flex flex-col">
                <div className="flex justify-between items-center text-sm mb-2">
                  <div className="flex items-center">
                    <button className="mr-2 text-green-500"><svg className="w-3 h-3 -rotate-90" fill="currentColor" viewBox="0 0 20 20"><path d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"></path></svg></button>
                    <span className="w-5 h-5 flex items-center justify-center rounded bg-green-600/20 text-green-400 text-[10px] mr-2">5</span>
                    <span className="text-text-dimmed">Necessities</span>
                    <span className="ml-4 font-semibold text-text-main">$645</span>
                  </div>
                  <span className="text-text-dimmed">$1,000</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2 relative">
                  <div className="bg-orange-500/50 border border-orange-500/80 h-2 rounded-full" style={{ width: '64.5%' }}></div>
                  <div className="absolute top-0 right-0 h-2 w-px bg-slate-500"></div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Next two weeks card */}
          <div className="card-bg rounded-2xl p-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-medium text-text-main m-0">Next two weeks</h2>
              <a className="text-sm text-text-dimmed hover:text-text-main flex items-center transition-colors" href="#">
                Recurrings <svg className="ml-1 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path></svg>
              </a>
            </div>
          </div>
        </div>
        
      </div>
    </div>
  );
}
