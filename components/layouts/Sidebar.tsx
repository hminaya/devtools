'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { POPULAR_TOOL_IDS, TOOLS, type Tool } from '../../config/tools';
import { TOOL_CATEGORIES } from '../../config/seo';
import { describeResultCount } from '../../utils/toolSearch';
import HighlightedName from '../search/HighlightedName';
import ToolSearchField from '../search/ToolSearchField';
import { TOOL_SEARCH_INPUT_ID, TOOL_SEARCH_LIST_ID, getResultId, useToolSearch } from '../search/useToolSearch';
import Logo from '../shared/Logo';

const RECENT_TOOLS_KEY = 'recent_tools';
const MAX_RECENT_TOOLS = 5;
const MAX_RELATED_TOOLS = 4;

function getToolsByIds(ids: readonly string[]): Tool[] {
  return ids
    .map((id) => TOOLS.find((tool) => tool.id === id))
    .filter((tool): tool is Tool => Boolean(tool));
}

const POPULAR_TOOLS = getToolsByIds(POPULAR_TOOL_IDS);

const MENU_CATEGORIES = TOOL_CATEGORIES.map((category) => ({
  ...category,
  tools: TOOLS.filter((tool) => tool.category === category.name),
})).filter((category) => category.tools.length > 0);

// Storage can be unavailable (private mode, blocked site data) or hold stale ids.
function readRecentToolIds(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT_TOOLS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id) => TOOLS.some((tool) => tool.id === id)) : [];
  } catch {
    return [];
  }
}

function saveRecentToolIds(ids: string[]) {
  try {
    localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(ids));
  } catch {
    // The menu still works without remembering recent tools.
  }
}

function Sidebar() {
  const pathname = usePathname();
  // The homepage has its own, larger search field, so the menu leaves it out there.
  const isHome = pathname === '/';
  const search = useToolSearch();
  const { query, setQuery, found, selectedIndex } = search;
  const isSearching = search.isSearching && !isHome;
  // Below the lg breakpoint the menu takes the place of the page instead of sitting beside it.
  const [isListOpen, setIsListOpen] = useState(false);
  const [recentToolIds, setRecentToolIds] = useState<string[]>([]);
  const savedScroll = useRef({ pathname, top: 0 });
  const navRef = useRef<HTMLElement>(null);

  const currentTool = TOOLS.find((tool) => tool.route === pathname);
  const currentToolId = currentTool?.id;

  const showList = () => {
    if (!isListOpen) savedScroll.current = { pathname, top: window.scrollY };
    setIsListOpen(true);
  };

  const toggleMenu = () => {
    if (isListOpen) {
      setIsListOpen(false);
    } else {
      setQuery('');
      showList();
    }
  };

  const handleSearchChange = (next: string) => {
    setQuery(next);
    navRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    if (next.trim()) showList();
    else setIsListOpen(false);
  };

  useEffect(() => {
    setIsListOpen(false);
    if (isHome) setQuery('');

    const recent = readRecentToolIds();
    if (!currentToolId) {
      setRecentToolIds(recent);
      return;
    }
    const next = [currentToolId, ...recent.filter((id) => id !== currentToolId)].slice(0, MAX_RECENT_TOOLS);
    saveRecentToolIds(next);
    setRecentToolIds(next);
  }, [currentToolId, isHome, pathname]);

  // Start the list at its top. On closing, go back to the same spot on the same page,
  // or to the top of a newly picked one.
  const wasListOpen = useRef(false);
  useEffect(() => {
    if (wasListOpen.current === isListOpen) return;
    wasListOpen.current = isListOpen;
    const isSamePage = savedScroll.current.pathname === window.location.pathname;
    window.scrollTo({ top: !isListOpen && isSamePage ? savedScroll.current.top : 0, behavior: 'instant' });
  }, [isListOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(target?.closest('input, textarea, select')) || target?.isContentEditable;
      const isShortcut =
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') || (event.key === '/' && !isTyping);

      if (isShortcut) {
        event.preventDefault();
        const input = document.getElementById(TOOL_SEARCH_INPUT_ID) as HTMLInputElement | null;
        input?.focus();
        input?.select();
      } else if (event.key === 'Escape') {
        setIsListOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // The first group follows context: related tools on a tool page, otherwise
  // recently used tools, or the popular ones for a first visit.
  const relatedTools = currentTool
    ? TOOLS.filter((tool) => tool.category === currentTool.category && tool.id !== currentTool.id && !tool.external)
        .slice(0, MAX_RELATED_TOOLS)
    : [];
  const recentTools = getToolsByIds(recentToolIds);
  const contextGroup =
    currentTool && relatedTools.length > 0
      ? { title: `Goes with ${currentTool.name}`, tools: relatedTools }
      : recentTools.length > 0
        ? { title: 'Recent', tools: recentTools }
        : { title: 'Popular', tools: POPULAR_TOOLS };

  const renderMenuItem = (tool: Tool) => {
    const isCurrent = tool.id === currentToolId;
    const className = `flex min-h-10 items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm leading-tight transition-colors ${
      isCurrent ? 'bg-blue-600 font-semibold text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;
    const content = (
      <>
        <span className="w-6 shrink-0 text-center text-base leading-none" aria-hidden="true">{tool.icon}</span>
        <span className="min-w-0">{tool.name}</span>
        {tool.external && <span className="ml-auto text-xs text-slate-400" aria-hidden="true">↗</span>}
      </>
    );

    return (
      <li key={tool.id}>
        {tool.external ? (
          <a href={tool.route} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
        ) : (
          <Link href={tool.route} prefetch={false} className={className} aria-current={isCurrent ? 'page' : undefined}>
            {content}
          </Link>
        )}
      </li>
    );
  };

  const groupHeadingClass = 'top-0 z-10 flex items-baseline lg:sticky justify-between gap-3 bg-slate-950 px-2.5 pb-1.5 pt-4 text-[13px] font-semibold text-slate-400';

  const searchResults = (
    <>
      <p role="status" className={found.results.length > 0 ? 'px-2.5 pb-1.5 pt-4 text-[13px] font-semibold text-slate-400' : 'px-2.5 py-5 text-sm text-slate-300'}>
        {found.results.length > 0
          ? describeResultCount(found)
          : 'Nothing found. Try the kind of data you have, like “json” or “certificate”.'}
      </p>
      {found.results.length > 0 && (
        <div id={TOOL_SEARCH_LIST_ID} role="listbox" aria-label="Matching tools">
          {found.results.map(({ tool, note }, index) => {
            const isCurrent = tool.id === currentToolId;
            const isSelected = index === selectedIndex;
            const linkProps = {
              id: getResultId(index),
              role: 'option',
              'aria-selected': isSelected,
              className: `flex min-h-12 items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm leading-tight ${
                isCurrent ? 'bg-blue-600 font-semibold text-white' : isSelected ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              } ${isSelected ? 'ring-1 ring-inset ring-slate-400' : ''}`,
            };
            const content = (
              <>
                <span className="w-6 shrink-0 text-center text-base leading-none" aria-hidden="true">{tool.icon}</span>
                <span className="min-w-0">
                  <HighlightedName name={tool.name} query={query} markClassName={`bg-transparent ${isCurrent ? 'text-white' : 'text-blue-300'}`} />
                  <span className={`mt-0.5 block text-xs font-normal ${isCurrent ? 'text-blue-100' : 'text-slate-400'}`}>
                    {note ?? tool.category}
                  </span>
                </span>
                {tool.external && <span className="ml-auto text-xs text-slate-400" aria-hidden="true">↗</span>}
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
    </>
  );

  const browseMenu = (
    <>
      <section aria-labelledby="menu-context-heading">
        <h2 id="menu-context-heading" className={groupHeadingClass}>
          <span className="truncate">{contextGroup.title}</span>
        </h2>
        <ul>{contextGroup.tools.map(renderMenuItem)}</ul>
      </section>

      {MENU_CATEGORIES.map((category) => (
        <section key={category.slug} aria-labelledby={`menu-${category.slug}-heading`}>
          <h2 id={`menu-${category.slug}-heading`} className={groupHeadingClass}>
            <Link
              href={`/tools/${category.slug}`}
              prefetch={false}
              className="hover:text-white hover:underline"
              aria-current={pathname === `/tools/${category.slug}` ? 'page' : undefined}
            >
              {category.name}
            </Link>
            <span className="font-normal tabular-nums">{category.tools.length}</span>
          </h2>
          <ul>{category.tools.map(renderMenuItem)}</ul>
        </section>
      ))}
    </>
  );

  return (
    // Below lg the wrapper is display: contents, so the top bar can stick to the page.
    <aside data-list-open={isListOpen} className="peer contents lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:bg-slate-950">
      <div className="sticky top-0 z-40 flex h-16 items-center gap-3 bg-slate-950 px-4 lg:static lg:h-auto lg:pb-4 lg:pt-5">
        <Link
          href="/"
          prefetch={false}
          className="mr-auto flex min-w-0 items-center gap-3"
          aria-label="developers.do home"
          onClick={() => {
            setIsListOpen(false);
            window.dispatchEvent(new Event('reset_tool_search'));
          }}
        >
          <Logo size={34} />
          <span className="min-w-0">
            <span className="block truncate text-base font-bold tracking-tight text-white">developers.do</span>
            <span className="hidden text-xs text-slate-400 lg:block">Tools for building things</span>
          </span>
        </Link>
        <button
          type="button"
          className="h-11 shrink-0 rounded-lg border border-white/20 px-4 text-sm font-semibold text-white lg:hidden"
          aria-controls="tool-navigation"
          aria-expanded={isListOpen}
          onClick={toggleMenu}
        >
          {isListOpen ? 'Close' : 'Menu'}
        </button>
      </div>

      {!isHome && (
        <div className="bg-slate-950 px-4 pb-4">
          <ToolSearchField
            search={search}
            onChange={handleSearchChange}
            onFocus={() => {
              if (search.isSearching) showList();
            }}
            tone="dark"
          />
        </div>
      )}

      <nav
        ref={navRef}
        id="tool-navigation"
        aria-label="Tool navigation"
        className={`min-h-dvh border-t border-white/10 bg-slate-950 px-2.5 pb-5 lg:block lg:min-h-0 lg:flex-1 lg:overflow-y-auto ${isListOpen ? 'block' : 'hidden'}`}
        onClick={(event) => {
          // Picking the page you are already on should still bring it back.
          const link = (event.target as HTMLElement).closest('a');
          if (link?.getAttribute('href') === pathname) setIsListOpen(false);
        }}
      >
        {isSearching ? searchResults : browseMenu}
      </nav>

      <div className="hidden justify-between border-t border-white/10 p-4 text-xs text-slate-400 lg:flex">
        <span>Free · No signup</span>
        <a className="hover:text-white" href="https://github.com/hminaya/devtools" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </aside>
  );
}

export default Sidebar;
