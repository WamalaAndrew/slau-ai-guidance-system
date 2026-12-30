import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveTab =
  | 'assessment'
  | 'placements'
  | 'mentors'
  | 'chat'
  | 'evaluation'
  | 'directorate';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  userEmail: string | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'assessment', label: 'Assessment' },
  { id: 'placements', label: 'Placements' },
  { id: 'mentors', label: 'Mentors' },
  { id: 'chat', label: 'Career Q&A' },
  { id: 'evaluation', label: 'Evaluation' },
  { id: 'directorate', label: 'Directorate' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  userEmail,
  authLoading,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:gap-6 sm:px-6 sm:py-3.5">
        <button
          type="button"
          onClick={() => onSelectTab('assessment')}
          className="inline-flex items-center gap-2.5 text-left font-display text-sm font-bold tracking-tight text-[#0F294A] whitespace-nowrap shrink-0 sm:text-base focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F294A]"
        >
          <img
            src="/assets/aistudio/image_79f3c111.png"
            alt="St. Lawrence University crest"
            className="h-8 w-8 rounded-xs object-contain shrink-0"
          />
          <span>SLAU Career Guidance</span>
        </button>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-5 lg:gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F294A] ${
                  isActive
                    ? 'font-semibold text-[#0F294A]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-3.5 h-0.5 bg-[#0F294A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          {authLoading ? (
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              Checking account
            </span>
          ) : userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${userEmail}`}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
            >
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-md bg-[#0F294A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173a66] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A]"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* Mobile Navigation Row (compact to stay under 15% mobile viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="flex items-center justify-between gap-0.5 overflow-x-auto border-t border-slate-100 px-2 py-1.5 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={`mobile-${item.id}`}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
