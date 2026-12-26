'use client';

import { useMemo, useState, type KeyboardEvent } from 'react';
import { searchTools } from '../../utils/toolSearch';

// Only one search field is on the page at a time, so these ids stay unique.
export const TOOL_SEARCH_INPUT_ID = 'tool-search';
export const TOOL_SEARCH_LIST_ID = 'tool-search-results';

export function getResultId(index: number): string {
  return `${TOOL_SEARCH_LIST_ID}-${index}`;
}

export function useToolSearch() {
  const [query, setQueryState] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const found = useMemo(() => searchTools(query), [query]);
  const isSearching = query.trim().length > 0;

  const setQuery = (next: string) => {
    setQueryState(next);
    setSelectedIndex(0);
  };

  const moveSelection = (step: number) => {
    const next = (selectedIndex + step + found.results.length) % found.results.length;
    setSelectedIndex(next);
    document.getElementById(getResultId(next))?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || found.results.length === 0) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveSelection(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      document.getElementById(getResultId(selectedIndex))?.click();
    }
  };

  return { query, setQuery, isSearching, found, selectedIndex, handleKeyDown };
}

export type ToolSearch = ReturnType<typeof useToolSearch>;
