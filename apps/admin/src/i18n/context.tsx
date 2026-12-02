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
  rbacUnauthorizedTitle: string;
  rbacUnauthorizedBody: string;
  rbacForbiddenTitle: string;
  rbacForbiddenBody: string;
  tabs: {
    overview: string;
    users: string;
    templates: string;
    payments: string;
    auditLogs: string;
  };
  metrics: {
    users: string;
    resumes: string;
    templates: string;
    revenue: string;
    paidPayments: string;
    activeSubscriptions: string;
    pdfExports: string;
  };
  users: {
    searchPlaceholder: string;
    email: string;
    name: string;
    role: string;
    resumes: string;
    payments: string;
    status: string;
    active: string;
    deleted: string;
    empty: string;
  };
  templates: {
    name: string;
    category: string;
    published: string;
    tier: string;
    priceUsd: string;
    actions: string;
    publishToggle: string;
    unpublishToggle: string;
    freeLabel: string;
    premiumLabel: string;
    savePrice: string;
  };
  payments: {
    recentTitle: string;
    allPaymentsTitle: string;
    subscriptionsTitle: string;
    user: string;
    purpose: string;
    amount: string;
    status: string;
    date: string;
    plan: string;
    periodEnd: string;
    empty: string;
  };
  auditLogs: {
    action: string;
    actor: string;
    entity: string;
    ip: string;
    time: string;
    empty: string;
  };
  login: {
    title: string;
    subtitle: string;
    emailLabel: string;
    passwordLabel: string;
    submitButton: string;
    adminRequiredError: string;
    genericError: string;
  };
}

const enAdmin: AdminMessages = {
  brand: 'CV Builder Admin',
  signIn: 'Admin Sign In',
  signOut: 'Sign Out',
  languageLabel: 'Language',
  overviewTitle: 'Platform Overview',
  overviewSubtitle: 'Manage users, templates, KHQR payments, subscriptions, and audit logs.',
  rbacUnauthorizedTitle: 'Administrator Sign-In Required',
  rbacUnauthorizedBody: 'Please sign in with an administrator account to load platform data.',
  rbacForbiddenTitle: 'Access Denied (ADMIN Role Required)',
  rbacForbiddenBody: 'Your signed-in account does not have ADMIN permissions for this console.',
  tabs: {
    overview: 'Overview',
    users: 'Users',
    templates: 'Templates',
    payments: 'Payments & Plans',
    auditLogs: 'Audit Logs',
  },
  metrics: {
    users: 'Total Users',
    resumes: 'Resumes Created',
    templates: 'Published / Total Templates',
    revenue: 'Total Revenue',
    paidPayments: 'Paid KHQR Orders',
    activeSubscriptions: 'Active Subscriptions',
    pdfExports: 'A4 PDF Exports',
  },
  users: {
    searchPlaceholder: 'Search users by email or name...',
    email: 'Email',
    name: 'Name',
    role: 'Role',
    resumes: 'Resumes',
    payments: 'Payments',
    status: 'Status',
    active: 'Active',
    deleted: 'Deleted',
    empty: 'No matching users found.',
  },
  templates: {
    name: 'Template',
    category: 'Style / Industry',
    published: 'Published',
    tier: 'Tier',
    priceUsd: 'Price (cents)',
    actions: 'Actions',
    publishToggle: 'Publish',
    unpublishToggle: 'Unpublish',
    freeLabel: 'Free',
    premiumLabel: 'Pro',
    savePrice: 'Save',
  },
  payments: {
    recentTitle: 'Recent Payments',
    allPaymentsTitle: 'Payments & Checkouts',
    subscriptionsTitle: 'Subscriptions',
    user: 'User',
    purpose: 'Purpose',
    amount: 'Amount',
    status: 'Status',
    date: 'Date',
    plan: 'Plan',
    periodEnd: 'Period End',
    empty: 'No records yet.',
  },
  auditLogs: {
    action: 'Action',
    actor: 'Actor',
    entity: 'Entity',
    ip: 'IP',
    time: 'Timestamp',
    empty: 'No audit log entries yet.',
  },
  login: {
    title: 'Admin Console Sign In',
    subtitle: 'Sign in with an administrator account to access platform controls.',
    emailLabel: 'Admin email',
    passwordLabel: 'Password',
    submitButton: 'Sign in to console',
    adminRequiredError: 'Access denied: this account does not have ADMIN role.',
    genericError: 'Sign in failed. Verify your credentials and try again.',
  },
};

const kmAdmin: AdminMessages = {
  brand: 'ផ្ទាំងគ្រប់គ្រង CV Builder',
  signIn: 'ចូលផ្ទាំងគ្រប់គ្រង',
  signOut: 'ចាកចេញ',
  languageLabel: 'ភាសា',
  overviewTitle: 'ទិដ្ឋភាពទូទៅនៃប្រព័ន្ធ',
  overviewSubtitle: 'គ្រប់គ្រងអ្នកប្រើប្រាស់ ទម្រង់ CV ការទូទាត់ KHQR គម្រោង និងកំណត់ត្រាសកម្មភាព។',
  rbacUnauthorizedTitle: 'ត្រូវការគណនីអ្នកគ្រប់គ្រង',
  rbacUnauthorizedBody: 'សូមចូលគណនីអ្នកគ្រប់គ្រង ដើម្បីមើលទិន្នន័យប្រព័ន្ធ។',
  rbacForbiddenTitle: 'គ្មានសិទ្ធិចូលប្រើ (ត្រូវការ ADMIN)',
  rbacForbiddenBody: 'គណនីរបស់អ្នកមិនមានសិទ្ធិ ADMIN សម្រាប់ផ្ទាំងគ្រប់គ្រងនេះទេ។',
  tabs: {
    overview: 'ទិដ្ឋភាពទូទៅ',
    users: 'អ្នកប្រើប្រាស់',
    templates: 'ទម្រង់ CV',
    payments: 'ការទូទាត់ និងគម្រោង',
    auditLogs: 'កំណត់ត្រាសកម្មភាព',
  },
  metrics: {
    users: 'អ្នកប្រើប្រាស់សរុប',
    resumes: 'CV ដែលបានបង្កើត',
    templates: 'ទម្រង់បានផ្សាយ / សរុប',
    revenue: 'ចំណូលសរុប',
    paidPayments: 'ការទូទាត់ KHQR ជោគជ័យ',
    activeSubscriptions: 'គម្រោងសកម្ម',
    pdfExports: 'ការនាំចេញ PDF A4',
  },
  users: {
    searchPlaceholder: 'ស្វែងរកអ្នកប្រើប្រាស់តាមអ៊ីមែល ឬឈ្មោះ...',
    email: 'អ៊ីមែល',
    name: 'ឈ្មោះ',
    role: 'តួនាទី',
    resumes: 'CV',
    payments: 'ការទូទាត់',
    status: 'ស្ថានភាព',
    active: 'សកម្ម',
    deleted: 'បានលុប',
    empty: 'មិនមានអ្នកប្រើប្រាស់ត្រូវនឹងការស្វែងរកទេ។',
  },
  templates: {
    name: 'ទម្រង់',
    category: 'រចនាបទ / វិស័យ',
    published: 'ការផ្សាយ',
    tier: 'កម្រិត',
    priceUsd: 'តម្លៃ (សេន)',
    actions: 'សកម្មភាព',
    publishToggle: 'ផ្សាយ',
    unpublishToggle: 'ផ្អាកផ្សាយ',
    freeLabel: 'ឥតគិតថ្លៃ',
    premiumLabel: 'Pro',
    savePrice: 'រក្សាទុក',
  },
  payments: {
    recentTitle: 'ការទូទាត់ថ្មីៗ',
    allPaymentsTitle: 'ប្រតិបត្តិការទូទាត់ទាំងអស់',
    subscriptionsTitle: 'គម្រោងជាវប្រចាំ',
    user: 'អ្នកប្រើប្រាស់',
    purpose: 'គោលបំណង',
    amount: 'ចំនួនទឹកប្រាក់',
    status: 'ស្ថានភាព',
    date: 'កាលបរិច្ឆេទ',
    plan: 'គម្រោង',
    periodEnd: 'ថ្ងៃផុតកំណត់',
    empty: 'មិនទាន់មានទិន្នន័យទេ។',
  },
  auditLogs: {
    action: 'សកម្មភាព',
    actor: 'អ្នកអនុវត្ត',
    entity: 'ប្រភេទទិន្នន័យ',
    ip: 'IP',
    time: 'ពេលវេលា',
    empty: 'មិនទាន់មានកំណត់ត្រាសកម្មភាពទេ។',
  },
  login: {
    title: 'ចូលផ្ទាំងគ្រប់គ្រងប្រព័ន្ធ',
    subtitle: 'ប្រើគណនីអ្នកគ្រប់គ្រងដើម្បីចូលមើលឧបករណ៍គ្រប់គ្រង។',
    emailLabel: 'អ៊ីមែលអ្នកគ្រប់គ្រង',
    passwordLabel: 'ពាក្យសម្ងាត់',
    submitButton: 'ចូលផ្ទាំងគ្រប់គ្រង',
    adminRequiredError: 'គ្មានសិទ្ធិ៖ គណនីនេះមិនមានតួនាទី ADMIN ទេ។',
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
