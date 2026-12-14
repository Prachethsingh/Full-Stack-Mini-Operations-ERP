/**
 * GlassCard — kept under its original name/API, now renders the warm
 * paper card style (cream card, ink border, hard offset shadow).
 *
 * Variants:
 *  - "default"  → .paper-card
 *  - "strong"   → .paper-card-strong (solid ink offset shadow)
 *
 * Optionally accepts extra CSS classes (e.g. "stat-card red").
 */

import React, { ReactNode } from 'react';

interface GlassCardProps {
  children: ReactNode;
  variant?: 'default' | 'strong';
  className?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
}

export default function GlassCard({
  children,
  variant = 'default',
  className = '',
  onClick,
  style,
}: GlassCardProps) {
  const baseClass = variant === 'strong' ? 'paper-card-strong' : 'paper-card';

  return (
    <div
      className={`${baseClass} ${className}`.trim()}
      onClick={onClick}
      style={style}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}
