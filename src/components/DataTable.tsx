import { useMemo, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'

export type DataColumn<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  searchText?: (row: T) => string
  className?: string
}

type DataTableProps<T> = {
  columns: DataColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  searchLabel: string
  emptyMessage?: string
}

function DataTable<T>({
  columns,
  rows,
  getRowKey,
  searchLabel,
  emptyMessage = 'No matching records.',
}: DataTableProps<T>) {
  const [query, setQuery] = useState('')
  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return rows
    return rows.filter((row) =>
      columns.some((column) =>
        column.searchText?.(row).toLowerCase().includes(normalizedQuery),
      ),
    )
  }, [columns, query, rows])

  return (
    <div className="data-table-wrap">
      <label className="table-search">
        <Search size={15} aria-hidden="true" />
        <span className="sr-only">{searchLabel}</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchLabel}
        />
      </label>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={column.className} scope="col">
                  {column.header}
                </th>
              ))}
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
      <div className="table-footnote">
        Showing {filteredRows.length} of {rows.length} demonstration records
      </div>
    </div>
  )
}

export default DataTable
