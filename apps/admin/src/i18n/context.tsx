'use client';

import * as React from 'react';

export type AdminLocale = 'en' | 'km';

export interface AdminMessages {
  brand: string;
  signIn: string;
  signOut: string;
  languageLabel: string;
  overviewTitle: string;
  overviewSubtitle: string;
  metrics: {
    users: string;
    templates: string;
    payments: string;
    auditLogs: string;
  };
  sections: {
    usersTitle: string;
    usersBody: string;
    templatesTitle: string;
    templatesBody: string;
    paymentsTitle: string;
    paymentsBody: string;
  };
  login: {
    title: string;
    subtitle: string;
    emailLabel: string;
    passwordLabel: string;
    submitButton: string;
    genericError: string;
  };
}

const enAdmin: AdminMessages = {
  brand: 'CV Builder Admin',
  signIn: 'Admin Sign In',
  signOut: 'Sign Out',
  languageLabel: 'Language',
  overviewTitle: 'Platform Overview',
  overviewSubtitle: 'Manage users, templates, KHQR payments, and audit logs.',
  metrics: {
    users: 'Registered Users',
    templates: 'Published Templates',
    payments: 'KHQR Transactions',
    auditLogs: 'Recent Audit Events',
  },
  sections: {
    usersTitle: 'User Management',
    usersBody: 'Account status, email verification, and soft-deletion audit trail ready for Sprint 9–10 wiring.',
    templatesTitle: 'Template Catalog',
    templatesBody: 'Publish/unpublish templates and toggle free vs. premium access tiers.',
    paymentsTitle: 'Payments & Invoices',
    paymentsBody: 'Review KHQR payment confirmations, subscriptions, and invoice records.',
  },
  login: {
    title: 'Admin Console Sign In',
    subtitle: 'Sign in with an administrator account to access platform controls.',
    emailLabel: 'Admin email',
    passwordLabel: 'Password',
    submitButton: 'Sign in to console',
    genericError: 'Sign in failed. Verify your credentials and try again.',
  },
};

const kmAdmin: AdminMessages = {
  brand: 'ផ្ទាំងគ្រប់គ្រង CV Builder',
  signIn: 'ចូលផ្ទាំងគ្រប់គ្រង',
  signOut: 'ចាកចេញ',
  languageLabel: 'ភាសា',
  overviewTitle: 'ទិដ្ឋភាពទូទៅនៃប្រព័ន្ធ',
  overviewSubtitle: 'គ្រប់គ្រងអ្នកប្រើប្រាស់ ទម្រង់ CV ការទូទាត់ KHQR និងកំណត់ត្រាសកម្មភាព។',
  metrics: {
    users: 'អ្នកប្រើប្រាស់សរុប',
    templates: 'ទម្រង់ដែលបានផ្សាយ',
    payments: 'ប្រតិបត្តិការ KHQR',
    auditLogs: 'កំណត់ត្រាសកម្មភាព',
  },
  sections: {
    usersTitle: 'ការគ្រប់គ្រងអ្នកប្រើប្រាស់',
    usersBody: 'ពិនិត្យស្ថានភាពគណនី ការផ្ទៀងផ្ទាត់អ៊ីមែល និងកំណត់ត្រាលុបគណនី។',
    templatesTitle: 'បញ្ជីទម្រង់ CV',
    templatesBody: 'បើកឬបិទការផ្សាយទម្រង់ និងកំណត់កម្រិតឥតគិតថ្លៃ ឬបង់ប្រាក់។',
    paymentsTitle: 'ការទូទាត់ និងវិក្កយបត្រ',
    paymentsBody: 'ពិនិត្យការបញ្ជាក់ការទូទាត់ KHQR និងប្រវត្តិវិក្កយបត្រ។',
  },
  login: {
    title: 'ចូលផ្ទាំងគ្រប់គ្រងប្រព័ន្ធ',
    subtitle: 'ប្រើគណនីអ្នកគ្រប់គ្រងដើម្បីចូលមើលឧបករណ៍គ្រប់គ្រង។',
    emailLabel: 'អ៊ីមែលអ្នកគ្រប់គ្រង',
    passwordLabel: 'ពាក្យសម្ងាត់',
    submitButton: 'ចូលផ្ទាំងគ្រប់គ្រង',
    genericError: 'ការចូលមិនបានសម្រេចទេ។ សូមពិនិត្យព័ត៌មានម្តងទៀត។',
  },
};

const AdminI18nContext = React.createContext<{
  locale: AdminLocale;
  messages: AdminMessages;
  setLocale: (next: AdminLocale) => void;
}>({
  locale: 'en',
  messages: enAdmin,
  setLocale: () => undefined,
});

/** Provides English/Khmer dictionary for the admin console. */
export function AdminI18nProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [locale, setLocaleState] = React.useState<AdminLocale>('en');

  React.useEffect(() => {
    const saved = window.localStorage.getItem('cvb_admin_locale');
    if (saved === 'en' || saved === 'km') setLocaleState(saved);
  }, []);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.locale = locale;
  }, [locale]);

  const setLocale = React.useCallback((next: AdminLocale) => {
    setLocaleState(next);
    window.localStorage.setItem('cvb_admin_locale', next);
  }, []);

  const value = React.useMemo(
    () => ({ locale, messages: locale === 'km' ? kmAdmin : enAdmin, setLocale }),
    [locale, setLocale],
  );

  return <AdminI18nContext.Provider value={value}>{children}</AdminI18nContext.Provider>;
}

export function useAdminI18n() {
  return React.useContext(AdminI18nContext);
}
