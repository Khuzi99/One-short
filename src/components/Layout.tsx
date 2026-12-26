import type { ReactNode } from 'react';
import { CalendarDays, Dumbbell, PlusCircle, User } from 'lucide-react';
import type { PageRoute, SelfProfile } from '../types';

interface LayoutProps {
  route: PageRoute;
  onNavigate: (next: 'events' | 'training' | 'create' | 'profile') => void;
  user: SelfProfile | null;
  onOpenAuth: () => void;
  children: ReactNode;
}

export function Layout({
  route,
  onNavigate,
  user,
  onOpenAuth,
  children,
}: LayoutProps) {
  const activeTab: 'events' | 'training' | 'create' | 'profile' =
    route === 'event-detail'
      ? 'events'
      : route === 'training-detail'
        ? 'training'
        : route;

  const tabs = [
    { id: 'events' as const, label: 'Events', Icon: CalendarDays },
    { id: 'training' as const, label: 'Training', Icon: Dumbbell },
    { id: 'create' as const, label: 'Create', Icon: PlusCircle },
    { id: 'profile' as const, label: 'Profile', Icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col text-[#F2F6F4]">
      {/* Desktop 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#090D0C]/82 backdrop-blur-xl border-b border-[#1F2E29]">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-[56px] md:h-[68px] flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-2.5 font-display text-xl md:text-[22px] font-extrabold tracking-tight text-[#F2F6F4] whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00E58F] to-[#00D4FF] text-[#052217] inline-flex items-center justify-center text-sm font-black shadow-[0_0_18px_-4px_rgba(0,229,143,0.75)] group-hover:scale-105 transition-transform">
              1S
            </span>
            <span>
              One <span className="text-[#00E58F]">Short</span>
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-2 p-1 rounded-2xl bg-[#101816]/85 border border-[#1E2C27]"
          >
            {tabs.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className={`min-h-[38px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#1B2B25] text-[#00E58F] shadow-[inset_0_0_0_1px_rgba(0,229,143,0.28)]'
                      : 'text-[#8F9E98] hover:text-[#F2F6F4]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="min-h-[38px] md:min-h-[42px] px-3.5 md:px-4 rounded-xl bg-[#14231E] border border-[#244036] text-[#00E58F] text-sm font-bold whitespace-nowrap shrink-0 hover:bg-[#1A2E27] transition-colors cursor-pointer tabular-nums"
              >
                {user.name.split(' ')[0]} · {user.xp} XP
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="cta-glow-emerald min-h-[38px] md:min-h-[42px] px-4 md:px-5 rounded-xl bg-[#00E58F] text-[#052217] text-sm font-extrabold whitespace-nowrap shrink-0 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-16">{children}</main>

      <footer className="hidden md:block border-t border-[#1A2622] bg-[#080C0B]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs text-[#7E8E88]">
          <div className="flex items-center gap-3">
            <span className="font-display font-extrabold text-sm text-[#F2F6F4]">
              One <span className="text-[#00E58F]">Short</span>
            </span>
            <span className="text-[#3A4C45]">·</span>
            <span>Pakistan sports, academies & campus XP</span>
          </div>
          <div className="flex items-center gap-5 font-semibold text-[#A5B4AE]">
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="hover:text-[#00E58F] transition-colors cursor-pointer"
            >
              Events
            </button>
            <button
              type="button"
              onClick={() => onNavigate('training')}
              className="hover:text-[#00D4FF] transition-colors cursor-pointer"
            >
              Training & Drills
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="hover:text-[#FFB020] transition-colors cursor-pointer"
            >
              Apply to Post
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="hover:text-[#00E58F] transition-colors cursor-pointer"
            >
              Leaderboard & Profile
            </button>
          </div>
          <span>Phone numbers stay strictly private.</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation: Events | Training | Create | Profile */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B1210]/94 backdrop-blur-xl border-t border-[#1F2E29] pb-safe"
      >
        <div className="grid grid-cols-4 h-[64px] items-center">
          {tabs.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`relative h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-[#00E58F]' : 'text-[#7F8F89]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-10 h-[3px] rounded-b-full bg-[#00E58F] shadow-[0_2px_12px_rgba(0,229,143,0.9)]" />
                )}
                <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.5 : 1.85} />
                <span className="text-[11px] font-semibold tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
