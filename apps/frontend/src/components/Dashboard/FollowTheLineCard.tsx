import React from 'react';
import type { FollowTheLineData } from '../../types/dashboard';

interface FollowTheLineCardProps {
  data: FollowTheLineData;
}

export default function FollowTheLineCard({ data }: FollowTheLineCardProps) {
  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-[22px] p-5 lg:p-6 text-white flex flex-col h-full relative overflow-hidden">
      {/* Title & Description */}
      <h2 className="app-text-title !text-[18px] mb-1 shrink-0">{data.title}</h2>
      <p className="app-text-data !text-[#718096] !font-medium leading-relaxed mb-3 max-w-[90%] shrink-0 text-[12px]">
        {data.description}
      </p>

      {/* Chart Stage — fills remaining height */}
      <div className="relative flex-1 min-h-0 mt-1">
        {/* Tooltip Badge */}
        <div className="absolute right-0 top-[-20px] bg-[#00d68f] text-black font-extrabold text-[12px] px-3 py-1.5 rounded-lg z-10 shadow-lg after:content-[''] after:absolute after:bottom-[-6px] after:right-3 after:border-l-[6px] after:border-l-transparent after:border-r-[6px] after:border-r-transparent after:border-top-[6px] after:border-top-[#00d68f]">
          {data.statusText}
        </div>

        <svg className="w-full h-full overflow-visible" viewBox="0 0 400 120" preserveAspectRatio="none">
          <defs>
            <linearGradient id="spendingLineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#d4e157" />
              <stop offset="30%" stopColor="#ff9f0a" />
              <stop offset="55%" stopColor="#00d68f" />
              <stop offset="85%" stopColor="#d4e157" />
              <stop offset="100%" stopColor="#00d68f" />
            </linearGradient>
            <filter id="spendingLineGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Benchmark Dashed Line */}
          <path 
            className="fill-none stroke-[#1e2d45] stroke-[2]" 
            strokeDasharray="4 4" 
            d={data.benchmarkPath} 
          />

          {/* Actual Spending Line */}
          <path 
            className="fill-none stroke-[4] stroke-round stroke-linejoin" 
            stroke="url(#spendingLineGradient)"
            d={data.actualPath}
            filter="drop-shadow(0 0 5px rgba(0, 214, 143, 0.25))"
          />

          {/* End Node */}
          <circle 
            cx="400" 
            cy="40" 
            r="5.5" 
            className="fill-[#050b14] stroke-[#00d68f] stroke-[4]" 
          />
        </svg>
      </div>
    </div>
  );
}
