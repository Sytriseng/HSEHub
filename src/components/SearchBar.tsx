import { Search } from 'lucide-react'

type SearchBarProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onKeyDown?: (key: string) => void
  placeholder?: string
  label?: string
}

function SearchBar({
  value,
  onChange,
  onSubmit,
  onKeyDown,
  placeholder = 'Search...',
  label = 'Search',
}: SearchBarProps) {
  return (
    <form
      className="search-bar"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <Search size={16} aria-hidden="true" />
      <input
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => onKeyDown?.(event.key)}
      />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Clear search">
          ×
        </button>
      )}
    </form>
  )
}

export default SearchBar
