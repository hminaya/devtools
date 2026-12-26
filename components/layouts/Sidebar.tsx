'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { POPULAR_TOOL_IDS, TOOLS, type Tool } from '../../config/tools';
import { TOOL_CATEGORIES } from '../../config/seo';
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

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-4 w-4">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path d="m16.5 16.5 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return open ? (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuFilter, setMenuFilter] = useState('');
  const [recentToolIds, setRecentToolIds] = useState<string[]>([]);

  const openSearch = useCallback(() => {
    triggerRef.current = document.activeElement as HTMLElement;
    setIsSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  }, []);

  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
    setSearchQuery('');
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }, []);

  const currentTool = TOOLS.find((tool) => tool.route === pathname);
  const currentToolId = currentTool?.id;

  useEffect(() => {
    setIsMobileOpen(false);
    setMenuFilter('');

    const recent = readRecentToolIds();
    if (!currentToolId) {
      setRecentToolIds(recent);
      return;
    }
    const next = [currentToolId, ...recent.filter((id) => id !== currentToolId)].slice(0, MAX_RECENT_TOOLS);
    saveRecentToolIds(next);
    setRecentToolIds(next);
  }, [currentToolId, pathname]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
      } else if (event.key === '/' && !isTyping) {
        event.preventDefault();
        openSearch();
      } else if (event.key === 'Escape') {
        setIsSearchOpen(false);
        setIsMobileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open_tool_search', openSearch);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open_tool_search', openSearch);
    };
  }, [openSearch]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const handleTrap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button, a[href], input, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleTrap);
    return () => window.removeEventListener('keydown', handleTrap);
  }, [isSearchOpen]);

  const results = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return POPULAR_TOOL_IDS
        .map((id) => TOOLS.find((tool) => tool.id === id))
        .filter((tool): tool is (typeof TOOLS)[number] => Boolean(tool));
    }

    return TOOLS.filter((tool) =>
      `${tool.name} ${tool.description} ${tool.category}`.toLowerCase().includes(query)
    ).slice(0, 12);
  }, [searchQuery]);

  const filterQuery = menuFilter.trim().toLowerCase();
  const menuCategories = TOOL_CATEGORIES.map((category) => ({
    ...category,
    tools: TOOLS.filter(
      (tool) => tool.category === category.name && `${tool.name} ${tool.category}`.toLowerCase().includes(filterQuery)
    ),
  })).filter((category) => category.tools.length > 0);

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

  const groupHeadingClass = 'sticky top-0 z-10 flex items-baseline justify-between gap-3 bg-slate-950 px-2.5 pb-1.5 pt-4 text-[13px] font-semibold text-slate-400';

  const navigation = (
    <>
      <div className="border-b border-white/10 px-4 py-5">
        <Link href="/" prefetch={false} className="flex items-center gap-3" aria-label="developers.do home">
          <Logo size={34} />
          <div>
            <span className="block text-base font-bold tracking-tight text-white">developers.do</span>
            <span className="block text-xs text-slate-400">Tools for building things</span>
          </div>
        </Link>

        <div className="mt-5 flex gap-2">
          <input
            type="search"
            value={menuFilter}
            onChange={(event) => setMenuFilter(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3.5 text-base text-white placeholder:text-slate-400 lg:text-sm"
            placeholder="Filter this menu"
            aria-label="Filter this menu"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Search tools"
            title="Search tools"
            onClick={() => openSearch()}
          >
            <SearchIcon />
            <kbd className="hidden font-sans text-xs text-slate-400 lg:inline">⌘K</kbd>
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 pb-5" aria-label="Tool navigation">
        {!filterQuery && (
          <section aria-labelledby="menu-context-heading">
            <h2 id="menu-context-heading" className={groupHeadingClass}>
              <span className="truncate">{contextGroup.title}</span>
            </h2>
            <ul>{contextGroup.tools.map(renderMenuItem)}</ul>
          </section>
        )}

        {menuCategories.map((category) => (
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

        {menuCategories.length === 0 && (
          <p className="px-2.5 py-5 text-sm text-slate-400" role="status">No tool matches “{menuFilter.trim()}”.</p>
        )}
      </nav>

      <div className="border-t border-white/10 p-4 text-xs text-slate-500">
        <div className="flex items-center justify-between">
          <span>Free · No signup</span>
          <a className="hover:text-white" href="https://github.com/hminaya/devtools" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        </div>
      </div>
    </>
  );

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur lg:hidden">
        <Link href="/" prefetch={false} className="flex min-w-0 flex-1 items-center gap-2.5" aria-label="developers.do home">
          <Logo size={30} />
          <span className="truncate font-bold tracking-tight text-slate-950">developers.do</span>
        </Link>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          aria-label="Search tools"
          onClick={() => openSearch()}
        >
          <SearchIcon />
        </button>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-lg bg-slate-950 text-white"
          aria-controls="mobile-navigation"
          aria-expanded={isMobileOpen}
          aria-label={isMobileOpen ? 'Close navigation' : 'Open navigation'}
          onClick={() => setIsMobileOpen((open) => !open)}
        >
          <MenuIcon open={isMobileOpen} />
        </button>
      </header>

      {isMobileOpen && (
        <button type="button" className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden" aria-label="Close navigation" onClick={() => setIsMobileOpen(false)} />
      )}

      <aside
        id="mobile-navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-72 max-w-[88vw] flex-col bg-slate-950 shadow-2xl transition-[transform,visibility] duration-200 lg:visible lg:static lg:z-auto lg:w-72 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
          isMobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        {navigation}
      </aside>

      {isSearchOpen && (
        <div
          ref={dialogRef}
          className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/55 px-4 pt-[8vh] backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Find a developer tool"
        >
          <button type="button" className="absolute inset-0" aria-label="Close search" onClick={closeSearch} />
          <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4">
              <SearchIcon />
              <input
                ref={searchInputRef}
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-slate-950 outline-none placeholder:text-slate-400"
                placeholder="Search JSON, SAML, regex, timestamps…"
                aria-label="Search tools"
              />
              <button type="button" className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-slate-50" onClick={closeSearch}>Esc</button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-2">
              <p className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                {searchQuery.trim() ? `${results.length} matches` : 'Popular tools'}
              </p>
              {results.length > 0 ? results.map((tool) => {
                const content = (
                  <>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg" aria-hidden="true">{tool.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-slate-900">{tool.name}</span>
                      <span className="block truncate text-sm text-slate-500">{tool.description}</span>
                    </span>
                    <span className="text-xs text-slate-400">{tool.category}</span>
                  </>
                );
                const className = 'flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50';

                return tool.external ? (
                  <a key={tool.id} className={className} href={tool.route} target="_blank" rel="noopener noreferrer" onClick={closeSearch}>{content}</a>
                ) : (
                  <Link key={tool.id} className={className} href={tool.route} prefetch={false} onClick={closeSearch}>{content}</Link>
                );
              }) : (
                <div className="px-4 py-12 text-center">
                  <p className="font-semibold text-slate-900">No tools found</p>
                  <p className="mt-1 text-sm text-slate-500">Try a task like “decode”, “convert”, or “generate”.</p>
                </div>
              )}
            </div>
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">Press <kbd className="font-semibold">/</kbd> anywhere to search</div>
          </div>
        </div>
      )}
    </>
  );
}

export default Sidebar;
