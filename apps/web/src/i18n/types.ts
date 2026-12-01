export type Locale = 'en' | 'km';

export interface WebMessages {
  brand: string;
  nav: {
    builder: string;
    dashboard: string;
    login: string;
    register: string;
    logout: string;
    languageLabel: string;
  };
  landing: {
    badge: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    highlightsTitle: string;
    highlights: {
      bilingualTitle: string;
      bilingualBody: string;
      structuredTitle: string;
      structuredBody: string;
      exportTitle: string;
      exportBody: string;
    };
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    forgotTitle: string;
    forgotSubtitle: string;
    resetTitle: string;
    resetSubtitle: string;
    verifyTitle: string;
    verifyChecking: string;
    verifySuccess: string;
    verifyMissingToken: string;
    verifyAction: string;
    fullNameLabel: string;
    emailLabel: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    loginButton: string;
    registerButton: string;
    googleButton: string;
    forgotLink: string;
    noAccountText: string;
    hasAccountText: string;
    sendResetButton: string;
    resetButton: string;
    passwordMismatch: string;
    guestAttachNotice: string;
    resetSentNotice: string;
    resetDoneNotice: string;
    registerSuccessNotice: string;
    backToLogin: string;
    genericError: string;
  };
  builder: {
    badge: string;
    title: string;
    subtitle: string;
    guestBanner: string;
    guestCta: string;
    savedLocally: string;
    editorHeading: string;
    previewHeading: string;
    nameLabel: string;
    jobTitleLabel: string;
    emailLabel: string;
    phoneLabel: string;
    locationLabel: string;
    summaryLabel: string;
    namePlaceholder: string;
    jobTitlePlaceholder: string;
    summaryPlaceholder: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    signedInAs: string;
    guestSessionNote: string;
    openBuilder: string;
    deleteAccountTitle: string;
    deleteAccountHint: string;
    deleteAccountButton: string;
    deleteConfirmPrompt: string;
    deleteSuccess: string;
  };
}
