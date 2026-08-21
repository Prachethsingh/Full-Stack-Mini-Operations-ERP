/**
 * GlassCard — Reusable glassmorphism card component.
 * Wraps children in a styled container using the Bauhaus design system.
 *
 * Variants:
 *  - "default"  → .glass-card (subtle frosted glass)
 *  - "strong"   → .glass-card-strong (heavier frosted glass)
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
  const baseClass = variant === 'strong' ? 'glass-card-strong' : 'glass-card';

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
