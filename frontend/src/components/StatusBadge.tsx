/**
 * StatusBadge — Colored status indicator component.
 * Converts a status string into the appropriate CSS modifier class
 * (e.g. "In Progress" → "in-progress") and renders it as a pill badge.
 *
 * Supported statuses (via CSS):
 *  - assigned, requested, pending  →  info (blue)
 *  - in-progress, dispatched       →  warning (amber)
 *  - completed, received, confirmed → success (green)
 *  - cancelled                      →  error (red)
 */

import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

/**
 * Converts a display status like "In Progress" to a CSS class like "in-progress".
 */
function statusToClass(status: string): string {
  return status.toLowerCase().replace(/\s+/g, '-');
}

export default function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  return (
    <span className={`status-badge ${statusToClass(status)} ${className}`.trim()}>
      {status}
    </span>
  );
}
