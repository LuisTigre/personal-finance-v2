import React from 'react';

interface SectionHeaderProps {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string; // e.g. for custom bg or backdrop-blur
  showBorder?: boolean;
}

/**
 * Standardized SectionHeader component based on high-density Bloomberg-style benchmarks.
 * Centralizes typography, spacing, and alignment for all dashboard panels.
 */
export default function SectionHeader({ 
  title, 
  icon, 
  actions, 
  className = "", 
  showBorder = true 
}: SectionHeaderProps) {
  return (
    <div className={`relative overflow-visible h-14 shrink-0 flex items-center justify-between px-6 transition-all ${showBorder ? 'border-b border-white/[0.03]' : ''} ${className}`}>
      {/* Left Identity Section */}
      <div className="flex items-center gap-2 overflow-hidden">
        {icon && (
          <div className="flex-shrink-0 flex items-center justify-center">
            {icon}
          </div>
        )}
        {title && (
          <span className="app-text-title text-white whitespace-nowrap truncate">
            {title}
          </span>
        )}
      </div>

      {/* Right Action Section */}
      {actions && (
        <div className="relative z-[60] flex items-center gap-2 px-1 overflow-visible">
          {actions}
        </div>
      )}
    </div>
  );
}
