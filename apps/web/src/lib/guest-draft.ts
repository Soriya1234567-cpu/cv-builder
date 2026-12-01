const GUEST_TOKEN_KEY = 'cvb_guest_token';
const GUEST_DRAFT_KEY = 'cvb_guest_draft_v1';

export interface GuestDraftBasics {
  fullName: string;
  jobTitle: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  updatedAt: string;
}

export const emptyGuestDraft: GuestDraftBasics = {
  fullName: '',
  jobTitle: '',
  email: '',
  phone: '',
  location: '',
  summary: '',
  updatedAt: '',
};

/** Returns or creates a browser-scoped guest token for attaching drafts on signup. */
export function getOrCreateGuestToken(): string {
  if (typeof window === 'undefined') return '';
  let token = window.localStorage.getItem(GUEST_TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID();
    window.localStorage.setItem(GUEST_TOKEN_KEY, token);
  }
  return token;
}

/** Reads existing guest token without creating one if absent. */
export function getGuestToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(GUEST_TOKEN_KEY);
}

/** Loads locally autosaved guest CV fields. */
export function loadGuestDraft(): GuestDraftBasics {
  if (typeof window === 'undefined') return emptyGuestDraft;
  try {
    const raw = window.localStorage.getItem(GUEST_DRAFT_KEY);
    if (!raw) return emptyGuestDraft;
    return { ...emptyGuestDraft, ...(JSON.parse(raw) as Partial<GuestDraftBasics>) };
  } catch {
    return emptyGuestDraft;
  }
}

/** Persists guest CV fields locally so refreshes never lose unsaved edits. */
export function saveGuestDraft(draft: GuestDraftBasics): void {
  if (typeof window === 'undefined') return;
  getOrCreateGuestToken();
  window.localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(draft));
}
