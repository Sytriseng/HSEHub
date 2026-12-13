import { Search } from 'lucide-react'
import type { KeyboardEvent } from 'react'

type SearchBarProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  placeholder?: string
  label?: string
  expanded?: boolean
  suggestionsId?: string
  activeDescendantId?: string
}

function SearchBar({
  value,
  onChange,
  onSubmit,
  onKeyDown,
  placeholder = 'Search...',
  label = 'Search',
  expanded = false,
  suggestionsId,
  activeDescendantId,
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
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? suggestionsId : undefined}
        aria-activedescendant={activeDescendantId}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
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
