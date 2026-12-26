'use client';

import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { describeResultCount } from '../../utils/toolSearch';
import HighlightedName from '../search/HighlightedName';
import ToolSearchField from '../search/ToolSearchField';
import { TOOL_SEARCH_LIST_ID, getResultId, useToolSearch } from '../search/useToolSearch';

const getScroller = () => document.getElementById('main-content');

// The homepage search: results take the place of the page content while typing.
function HomeSearch({ children }: { children: ReactNode }) {
  const search = useToolSearch();
  const { query, setQuery, isSearching, found, selectedIndex } = search;
  const savedScroll = useRef(0);
  const wasSearching = useRef(false);

  const handleChange = (next: string) => {
    if (!isSearching) savedScroll.current = getScroller()?.scrollTop ?? 0;
    setQuery(next);
  };

  useEffect(() => {
    if (wasSearching.current === isSearching) return;
    wasSearching.current = isSearching;
    getScroller()?.scrollTo({ top: isSearching ? 0 : savedScroll.current, behavior: 'instant' });
  }, [isSearching]);

  // The logo links here, so using it while searching should bring the page back.
  useEffect(() => {
    const reset = () => setQuery('');
    window.addEventListener('reset_tool_search', reset);
    return () => window.removeEventListener('reset_tool_search', reset);
  }, []);

  return (
    <>
      <div className="z-20 border-b border-slate-200 bg-white px-5 focus-within:shadow-[inset_0_-2px_0_#2563eb] sm:px-8 lg:sticky lg:top-0 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <ToolSearchField search={search} onChange={handleChange} tone="light" />
        </div>
      </div>

      {isSearching && (
        <div className="px-5 py-6 sm:px-8 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-7xl">
            <p role="status" className={found.results.length > 0 ? 'mb-2.5 text-sm text-slate-600' : 'text-slate-700'}>
              {found.results.length > 0
                ? describeResultCount(found)
                : 'Nothing found. Try the kind of data you have, like “json” or “certificate”.'}
            </p>
            {found.results.length > 0 && (
              <div
                id={TOOL_SEARCH_LIST_ID}
                role="listbox"
                aria-label="Matching tools"
                className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                {found.results.map(({ tool, note }, index) => {
                  const isSelected = index === selectedIndex;
                  const linkProps = {
                    id: getResultId(index),
                    role: 'option',
                    'aria-selected': isSelected,
                    className: `flex min-h-[68px] items-center gap-4 px-4 py-3 ${
                      isSelected ? 'bg-blue-50 shadow-[inset_0_0_0_2px_#93c5fd]' : 'hover:bg-slate-50'
                    }`,
                  };
                  const content = (
                    <>
                      <span className="w-7 shrink-0 text-center text-xl leading-none" aria-hidden="true">{tool.icon}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-slate-900">
                          <HighlightedName name={tool.name} query={query} markClassName="rounded-sm bg-blue-200 text-inherit" />
                        </span>
                        <span className="block text-sm text-slate-600">
                          {tool.description}
                          {note && <em>. {note}</em>}
                        </span>
                      </span>
                      <span className="ml-auto hidden shrink-0 text-sm text-slate-500 sm:block">
                        {tool.category}
                        {tool.external && ' ↗'}
                      </span>
                    </>
                  );

                  return tool.external ? (
                    <a key={tool.id} {...linkProps} href={tool.route} target="_blank" rel="noopener noreferrer">{content}</a>
                  ) : (
                    <Link key={tool.id} {...linkProps} href={tool.route} prefetch={false}>{content}</Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <div hidden={isSearching}>{children}</div>
    </>
  );
}

export default HomeSearch;
