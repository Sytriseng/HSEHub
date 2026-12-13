import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Search } from 'lucide-react'

export type DataColumn<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  searchText?: (row: T) => string
  sortValue?: (row: T) => string | number
  className?: string
}

type DataTableProps<T> = {
  columns: DataColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  searchLabel: string
  emptyMessage?: string
  footnote?: ReactNode
  searchQuery?: string
  onSearchChange?: (query: string) => void
  showSearch?: boolean
}

function DataTable<T>({
  columns,
  rows,
  getRowKey,
  searchLabel,
  emptyMessage = 'No matching records.',
  footnote,
  searchQuery,
  onSearchChange,
  showSearch = true,
}: DataTableProps<T>) {
  const [localQuery, setLocalQuery] = useState('')
  const query = searchQuery ?? localQuery
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const filtered = !normalizedQuery ? rows : rows.filter((row) =>
      columns.some((column) =>
        column.searchText?.(row).toLowerCase().includes(normalizedQuery),
      ),
    )
    const activeColumn = columns.find((column) => column.key === sortKey && column.sortValue)
    if (!activeColumn) return filtered
    const direction = sortDirection === 'asc' ? 1 : -1
    return [...filtered].sort((first, second) => {
      const firstValue = activeColumn.sortValue?.(first) ?? ''
      const secondValue = activeColumn.sortValue?.(second) ?? ''
      if (typeof firstValue === 'number' && typeof secondValue === 'number') {
        return (firstValue - secondValue) * direction
      }
      return String(firstValue).localeCompare(String(secondValue), undefined, { numeric: true, sensitivity: 'base' }) * direction
    })
  }, [columns, query, rows, sortDirection, sortKey])

  return (
    <div className="data-table-wrap">
      {showSearch && (
        <label className="table-search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">{searchLabel}</span>
          <input
            value={query}
            onChange={(event) => {
              if (onSearchChange) onSearchChange(event.target.value)
              else setLocalQuery(event.target.value)
            }}
            placeholder={searchLabel}
          />
        </label>
      )}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
                {columns.map((column) => {
                  const isSorted = sortKey === column.key
                  return (
                    <th key={column.key} className={column.className} scope="col" aria-sort={column.sortValue ? (isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}>
                      {column.sortValue ? (
                        <button
                          type="button"
                          className="table-sort"
                          onClick={() => {
                            if (isSorted) setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc')
                            else {
                              setSortKey(column.key)
                              setSortDirection('asc')
                            }
                          }}
                        >
                          {column.header}
                          {isSorted && (sortDirection === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                        </button>
                      ) : column.header}
                    </th>
                  )
                })}
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row) => (
              <tr key={getRowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
            {filteredRows.length === 0 && (
              <tr>
                <td className="table-empty" colSpan={columns.length}>{emptyMessage}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footnote">{footnote ?? `Showing ${filteredRows.length} of ${rows.length} records`}</div>
    </div>
  )
}

export default DataTable
