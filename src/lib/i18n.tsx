"use client";

import { useSyncExternalStore } from "react";
import { Languages } from "lucide-react";
import { cn } from "./utils";

export type AppLanguage = "en" | "hi" | "mr";

export const LANGUAGES: {
  code: AppLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
}[] = [
  { code: "en", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", shortLabel: "हिन्दी" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी", shortLabel: "मराठी" },
];

const STORAGE_KEY = "spendflow-language";

const TRANSLATIONS = {
  en: {
    brandSub: "Personal Finance",
    addTransaction: "Add transaction",
    signOut: "Sign out",
    navDashboard: "Dashboard",
    navOverview: "Overview",
    navTransactions: "Transactions",
    navCalendar: "Calendar",
    navRecurring: "Recurring",
    navBudgets: "Budgets",
    navAccounts: "Accounts",
    navReports: "Reports",
    navCategories: "Categories",
    navSettings: "Settings",
    navAdmin: "Super Admin",
    navAuditLogs: "Audit Logs",
    lightMode: "Light mode",
    darkMode: "Dark mode",
    language: "Language",
    languageDesc: "Choose your preferred display language for SpendFlow.",
    settingsTitle: "Settings",
    settingsSub: "Manage your profile, preferred currency, language, and data exports.",
    profilePreferences: "Profile & Preferences",
    emailAddress: "Email address",
    displayName: "Display name",
    defaultCurrency: "Default currency",
    budgetCycleDay: "Budget cycle start day",
    saveChanges: "Save changes",
    convertAndSave: "Convert to {currency} & save",
    passwordTitle: "Password",
    passwordDesc: "Update your account password anytime.",
    changePassword: "Change password",
    exportTitle: "Export Your Data",
    exportDesc: "Download a complete CSV backup of all your recorded transactions.",
    downloadBackup: "Download full CSV backup",
    appearance: "Appearance",
    welcomeBack: "Welcome back",
    totalBalance: "Total Balance",
    income: "Income",
    expense: "Expense",
    netCashflow: "Net Cashflow",
    savingsRate: "Savings Rate",
    today: "Today",
    askAi: "Ask AI",
    allUsers: "All users",
    thisMonth: "This Month",
    last3Months: "Last 3 Months",
    last6Months: "Last 6 Months",
    last12Months: "Last 12 Months",
    thisYear: "This Year",
    customDateRange: "Custom date range",
    applyFilter: "Apply filter",
    cancel: "Cancel",
  },
  hi: {
    brandSub: "व्यक्तिगत वित्त",
    addTransaction: "लेन-देन जोड़ें",
    signOut: "साइन आउट",
    navDashboard: "डैशबोर्ड",
    navOverview: "सारांश",
    navTransactions: "लेन-देन",
    navCalendar: "कैलेंडर",
    navRecurring: "आवर्ती भुगतान",
    navBudgets: "बजट",
    navAccounts: "खाते",
    navReports: "रिपोर्ट",
    navCategories: "श्रेणियाँ",
    navSettings: "सेटिंग्स",
    navAdmin: "सुपर एडमिन",
    navAuditLogs: "ऑडिट लॉग",
    lightMode: "लाइट मोड",
    darkMode: "डार्क मोड",
    language: "भाषा",
    languageDesc: "SpendFlow के लिए अपनी पसंदीदा भाषा चुनें।",
    settingsTitle: "सेटिंग्स",
    settingsSub: "अपनी प्रोफ़ाइल, मुद्रा, भाषा और डेटा बैकअप प्रबंधित करें।",
    profilePreferences: "प्रोफ़ाइल और प्राथमिकताएँ",
    emailAddress: "ईमेल पता",
    displayName: "प्रदर्शन नाम",
    defaultCurrency: "डिफ़ॉल्ट मुद्रा",
    budgetCycleDay: "बजट चक्र प्रारंभ दिन",
    saveChanges: "परिवर्तन सहेजें",
    convertAndSave: "{currency} में बदलें और सहेजें",
    passwordTitle: "पासवर्ड",
    passwordDesc: "अपना खाता पासवर्ड कभी भी अपडेट करें।",
    changePassword: "पासवर्ड बदलें",
    exportTitle: "डेटा निर्यात करें",
    exportDesc: "अपने सभी लेन-देन का पूरा CSV बैकअप डाउनलोड करें।",
    downloadBackup: "पूरा CSV बैकअप डाउनलोड करें",
    appearance: "दिखावट",
    welcomeBack: "वापस स्वागत है",
    totalBalance: "कुल बैलेंस",
    income: "आय",
    expense: "खर्च",
    netCashflow: "शुद्ध नकदी प्रवाह",
    savingsRate: "बचत दर",
    today: "आज",
    askAi: "AI से पूछें",
    allUsers: "सभी उपयोगकर्ता",
    thisMonth: "इस महीने",
    last3Months: "पिछले 3 महीने",
    last6Months: "पिछले 6 महीने",
    last12Months: "पिछले 12 महीने",
    thisYear: "इस वर्ष",
    customDateRange: "कस्टम तारीख सीमा",
    applyFilter: "फ़िल्टर लागू करें",
    cancel: "रद्द करें",
  },
  mr: {
    brandSub: "वैयक्तिक वित्त",
    addTransaction: "व्यवहार जोडा",
    signOut: "साइन आउट",
    navDashboard: "डॅशबोर्ड",
    navOverview: "सारांश",
    navTransactions: "व्यवहार",
    navCalendar: "कॅलेंडर",
    navRecurring: "आवर्ती व्यवहार",
    navBudgets: "बजेट",
    navAccounts: "खाती",
    navReports: "अहवाल",
    navCategories: "श्रेण्या",
    navSettings: "सेटिंग्ज",
    navAdmin: "सुपर अ‍ॅडमिन",
    navAuditLogs: "ऑडिट लॉग",
    lightMode: "लाइट मोड",
    darkMode: "डार्क मोड",
    language: "भाषा",
    languageDesc: "SpendFlow साठी तुमची आवडती भाषा निवडा.",
    settingsTitle: "सेटिंग्ज",
    settingsSub: "तुमचे प्रोफाइल, चलन, भाषा आणि डेटा बॅकअप व्यवस्थापित करा.",
    profilePreferences: "प्रोफाइल आणि प्राधान्ये",
    emailAddress: "ईमेल पत्ता",
    displayName: "प्रदर्शन नाव",
    defaultCurrency: "डीफॉल्ट चलन",
    budgetCycleDay: "बजेट चक्र सुरुवात दिवस",
    saveChanges: "बदल जतन करा",
    convertAndSave: "{currency} मध्ये रूपांतरित करून जतन करा",
    passwordTitle: "पासवर्ड",
    passwordDesc: "तुमचा खाते पासवर्ड कधीही बदला.",
    changePassword: "पासवर्ड बदला",
    exportTitle: "डेटा निर्यात करा",
    exportDesc: "तुमच्या सर्व व्यवहारांचा संपूर्ण CSV बॅकअप डाउनलोड करा.",
    downloadBackup: "संपूर्ण CSV बॅकअप डाउनलोड करा",
    appearance: "दिसणे",
    welcomeBack: "पुन्हा स्वागत आहे",
    totalBalance: "एकूण शिल्लक",
    income: "उत्पन्न",
    expense: "खर्च",
    netCashflow: "निव्वळ रोकड प्रवाह",
    savingsRate: "बचत दर",
    today: "आज",
    askAi: "AI ला विचारा",
    allUsers: "सर्व वापरकर्ते",
    thisMonth: "या महिन्यात",
    last3Months: "मागील 3 महिने",
    last6Months: "मागील 6 महिने",
    last12Months: "मागील 12 महिने",
    thisYear: "या वर्षी",
    customDateRange: "कस्टम तारीख श्रेणी",
    applyFilter: "फिल्टर लागू करा",
    cancel: "रद्द करा",
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot(): AppLanguage {
  if (typeof window === "undefined") return "en";
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === "hi" || val === "mr" || val === "en") return val;
  } catch {
    // ignore storage errors
  }
  return "en";
}

function getServerSnapshot(): AppLanguage {
  return "en";
}

export function setAppLanguage(lang: AppLanguage) {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    }
  } catch {
    // ignore
  }
  listeners.forEach((cb) => cb());
}

export function useLanguage() {
  const language = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const t = (key: TranslationKey, vars?: Record<string, string>): string => {
    const dict = TRANSLATIONS[language] ?? TRANSLATIONS.en;
    let text: string = dict[key] ?? TRANSLATIONS.en[key];
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replace(`{${k}}`, v);
      }
    }
    return text;
  };

  return { language, setLanguage: setAppLanguage, t };
}

export function LanguageSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-xl border border-border bg-muted p-0.5",
        compact ? "w-full" : "inline-flex",
        className
      )}
      role="group"
      aria-label="Language selector"
    >
      {!compact && (
        <Languages className="ml-2 mr-1 h-3.5 w-3.5 text-muted-foreground shrink-0" />
      )}
      {LANGUAGES.map((lang) => {
        const active = language === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => setLanguage(lang.code)}
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer",
              compact && "flex-1 text-center",
              active
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {compact ? lang.shortLabel : lang.nativeLabel}
          </button>
        );
      })}
    </div>
  );
}
