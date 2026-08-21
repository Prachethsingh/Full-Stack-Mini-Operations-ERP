/**
 * DataTable — Reusable data table component.
 * Renders a scrollable, styled table using the .data-table design system classes.
 *
 * Accepts:
 *  - columns: array of column definitions (header label + accessor or render fn)
 *  - data: array of row objects
 *  - onRowClick: optional row click handler
 *  - emptyMessage: message when data is empty
 */

import React, { ReactNode } from 'react';

export interface Column<T> {
  /** Column header label */
  header: string;
  /** Property key on T, or a render function */
  accessor?: keyof T;
  /** Custom render function — takes precedence over accessor */
  render?: (row: T, index: number) => ReactNode;
  /** Optional inline style for <th> and <td> */
  style?: React.CSSProperties;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  onRowClick?: (row: T, index: number) => void;
  emptyMessage?: string;
  className?: string;
  style?: React.CSSProperties;
}

export default function DataTable<T>({
  columns,
  data,
  onRowClick,
  emptyMessage = 'No records found.',
  className = '',
  style,
}: DataTableProps<T>) {
  return (
    <div className={`data-table-wrapper ${className}`.trim()} style={style}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th key={i} style={col.style}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ textAlign: 'center', padding: '2rem' }}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                onClick={onRowClick ? () => onRowClick(row, rowIdx) : undefined}
                style={onRowClick ? { cursor: 'pointer' } : undefined}
              >
                {columns.map((col, colIdx) => (
                  <td key={colIdx} style={col.style}>
                    {col.render
                      ? col.render(row, rowIdx)
                      : col.accessor
                        ? String((row as Record<string, unknown>)[col.accessor as string] ?? '')
                        : ''}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
