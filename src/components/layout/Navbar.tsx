import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Atom, LogOut, Menu, User, X } from 'lucide-react';
import { useAuth } from '../../context/authContextStore';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Primitives';
import { useToast } from '../ui/toastContext';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Courses', to: '/courses' },
  { label: 'Lab', to: '/lab' },
  { label: 'Challenges', to: '/challenges' },
  { label: 'Progress', to: '/progress' },
  { label: 'About', to: '/about' },
];

export function Navbar() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { isAuthenticated, user, profile, signOut } = useAuth();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleSignOut = async () => {
    await signOut();
    pushToast({ title: 'Signed out', tone: 'info' });
    navigate('/');
  };

  const displayName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '') ||
    user?.email?.split('@')[0] ||
    'Profile';

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#000000]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-full py-1 pr-2 text-white hover:opacity-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/10 text-[#00D2FF]">
            <Atom className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-xl tracking-tight text-white">QBridge</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 rounded-full border border-white/10 bg-[#09090B] p-1"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#1E1F26] text-[#00D2FF] border border-[#00D2FF]/35'
                    : 'text-[#C6C5D5] hover:text-white border border-transparent',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/profile"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-white hover:border-[#00D2FF]/40"
              >
                <User className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{displayName}</span>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Sign out">
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </Button>
            </div>
          ) : (
            <Link to="/sign-in" className="hidden sm:inline-flex">
              <Button variant="primary" size="md">
                Sign In
              </Button>
            </Link>
          )}

          <button
            type="button"
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#18181B] text-white hover:border-white/25"
            aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setDrawerOpen((prev) => !prev)}
          >
            {drawerOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-white/10 bg-[#09090B] px-4 py-4 sm:px-6"
        >
          <nav aria-label="Mobile links" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-4 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#1E1F26] text-[#00D2FF] border border-[#00D2FF]/35'
                      : 'text-[#C6C5D5] hover:bg-white/5 hover:text-white border border-transparent',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-4">
            {isAuthenticated ? (
              <>
                <Link to="/profile" className="flex-1">
                  <Button variant="secondary" size="md" className="w-full">
                    Profile
                  </Button>
                </Link>
                <Button
                  variant="primary"
                  size="md"
                  className="flex-1"
                  onClick={handleSignOut}
                >
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/sign-in" className="flex-1">
                  <Button variant="primary" size="md" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link to="/sign-up" className="flex-1">
                  <Button variant="secondary" size="md" className="w-full">
                    Sign Up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
