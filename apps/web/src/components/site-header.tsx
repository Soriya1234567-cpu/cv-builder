'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FileText, Globe, LogOut, User } from 'lucide-react';
import { Button } from '@cv-builder/ui';
import { useI18n } from '@/i18n/context';
import { AUTH_CHANGED_EVENT, authApi, type AuthUser } from '@/lib/api-client';

/** Top navigation bar with Khmer/English locale switcher, active state, and auth-aware controls. */
export function SiteHeader(): React.JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, messages, setLocale } = useI18n();
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = React.useState(false);

  const loadSession = React.useCallback((): void => {
    authApi
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setAuthLoaded(true);
      });
  }, []);

  React.useEffect(() => {
    loadSession();
  }, [pathname, loadSession]);

  React.useEffect(() => {
    const onAuthChanged = () => loadSession();
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
  }, [loadSession]);

  async function handleLogout(): Promise<void> {
    await authApi.logout().catch(() => undefined);
    setUser(null);
    router.push('/login');
  }

  const navItems = [
    { href: '/templates', label: messages.nav.templates, cls: '' },
    { href: '/builder', label: messages.nav.builder, cls: '' },
    { href: '/billing', label: messages.nav.billing, cls: 'hidden md:inline-flex' },
    {
      href: '/dashboard',
      label: messages.nav.dashboard,
      cls: user ? 'inline-flex' : 'hidden sm:inline-flex',
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold text-slate-900">
          <FileText className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <span>{messages.brand}</span>
        </Link>

        <nav className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-3" aria-label="Main navigation">
          {navItems.map((item) => (
            <Button
              key={item.href}
              variant="ghost"
              size="sm"
              asChild
              className={`px-2 sm:px-3 ${item.cls}`.trim()}
            >
              <Link href={item.href} aria-current={pathname === item.href ? 'page' : undefined}>
                {item.label}
              </Link>
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLocale(locale === 'en' ? 'km' : 'en')}
            aria-label={messages.nav.languageLabel}
            className="px-2 sm:px-3"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'en' ? 'ខ្មែរ' : 'EN'}</span>
          </Button>
          {user ? (
            <>
              <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/dashboard">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user.fullName || user.email}</span>
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleLogout()}
                className="px-2 sm:px-3"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.nav.logout}</span>
              </Button>
            </>
          ) : authLoaded ? (
            <>
              <Button variant="outline" size="sm" asChild className="px-2 sm:px-3">
                <Link href="/login" aria-current={pathname === '/login' ? 'page' : undefined}>
                  {messages.nav.login}
                </Link>
              </Button>
              <Button size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/register" aria-current={pathname === '/register' ? 'page' : undefined}>
                  {messages.nav.register}
                </Link>
              </Button>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
