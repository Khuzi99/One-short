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
    <div className="min-h-screen flex flex-col bg-[#090D0C] text-[#F2F6F4]">
      {/* Desktop 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#090D0C]/90 backdrop-blur-md border-b border-[#1E2A26]">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-[54px] md:h-16 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="font-display text-xl md:text-[22px] font-extrabold tracking-tight text-[#F2F6F4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            One <span className="text-[#00E58F]">Short</span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#8F9E98]"
          >
            {tabs.map((t) => {
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onNavigate(t.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#F2F6F4] border-[#00E58F]'
                      : 'border-transparent hover:text-[#F2F6F4]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="min-h-[38px] md:min-h-[42px] px-3.5 md:px-4 rounded-xl bg-[#15221E] border border-[#243831] text-[#00E58F] text-sm font-bold whitespace-nowrap shrink-0 hover:bg-[#1B2C27] transition-colors cursor-pointer tabular-nums"
              >
                {user.name.split(' ')[0]} · {user.xp} XP
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[38px] md:min-h-[42px] px-4 md:px-5 rounded-xl bg-[#00E58F] text-[#052217] text-sm font-bold whitespace-nowrap shrink-0 hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-14">{children}</main>

      <footer className="hidden md:block border-t border-[#1A2421] bg-[#0B100F]">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[#7E8E88]">
          <span>One Short · Pakistan sports, academies & campus XP</span>
          <span>Phone numbers stay strictly private and are never shown publicly.</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation: Events | Training | Create | Profile */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D1412]/95 backdrop-blur-md border-t border-[#1F2C28] pb-safe"
      >
        <div className="grid grid-cols-4 h-[62px] items-center">
          {tabs.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-[#00E58F]' : 'text-[#7F8F89]'
                }`}
              >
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
