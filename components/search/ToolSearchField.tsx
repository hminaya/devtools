'use client';

import { TOOL_SEARCH_INPUT_ID, TOOL_SEARCH_LIST_ID, getResultId, type ToolSearch } from './useToolSearch';

interface ToolSearchFieldProps {
  search: ToolSearch;
  onChange: (query: string) => void;
  onFocus?: () => void;
  tone: 'dark' | 'light';
}

const TONES = {
  dark: {
    field: 'rounded-xl border border-slate-600 bg-white/10 pl-3 pr-1 text-slate-400 focus-within:border-blue-300',
    input: 'h-11 text-base text-white placeholder:text-slate-400 lg:text-sm',
    kbd: 'border-slate-600 text-slate-400',
    clear: 'text-slate-300 hover:text-white',
  },
  light: {
    field: 'text-slate-500',
    input: 'h-14 text-lg text-slate-950 placeholder:text-slate-500 lg:h-16 lg:text-xl',
    kbd: 'border-slate-200 text-slate-500',
    clear: 'text-slate-600 hover:text-slate-950',
  },
} as const;

function ToolSearchField({ search, onChange, onFocus, tone }: ToolSearchFieldProps) {
  const styles = TONES[tone];
  const hasResults = search.isSearching && search.found.results.length > 0;

  const clear = () => {
    onChange('');
    document.getElementById(TOOL_SEARCH_INPUT_ID)?.focus();
  };

  return (
    <div role="search" className={`flex items-center gap-2.5 ${styles.field}`}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5 shrink-0">
        <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
        <path d="m16.5 16.5 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        id={TOOL_SEARCH_INPUT_ID}
        type="text"
        role="combobox"
        aria-label="Search tools"
        aria-expanded={hasResults}
        aria-controls={hasResults ? TOOL_SEARCH_LIST_ID : undefined}
        aria-activedescendant={hasResults ? getResultId(search.selectedIndex) : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="go"
        placeholder="Search tools"
        value={search.query}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onChange('');
          else search.handleKeyDown(event);
        }}
        className={`min-w-0 flex-1 bg-transparent outline-none! ${styles.input}`}
      />
      {search.query ? (
        <button type="button" onClick={clear} className={`h-10 shrink-0 rounded-lg px-2 text-sm font-semibold ${styles.clear}`}>
          Clear
        </button>
      ) : (
        <kbd className={`mr-2 hidden shrink-0 rounded border px-1.5 py-0.5 font-sans text-xs lg:inline ${styles.kbd}`}>⌘K</kbd>
      )}
    </div>
  );
}

export default ToolSearchField;
