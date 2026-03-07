"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

export type Language = "en" | "ar";

const translations = {
  en: {
    // Topbar
    "topbar.logout": "Log out",
    "topbar.langSwitch": "AR",

    // Sidebar
    "nav.dashboard": "Dashboard",
    "nav.projects": "Projects",
    "nav.frontCloudAI": "Front Cloud AI",
    "nav.brandVoice": "Brand Voice",
    "nav.aiAnalysis": "AI Analysis",
    "nav.wallet": "Wallet",
    "nav.billing": "Billing",
    "nav.settings": "Settings",
    "nav.tokenUsage": "Token Usage",
    "nav.platformSubtitle": "Creative AI Platform",

    // Dashboard stat cards
    "dashboard.generationsTitle": "Generations This Month",
    "dashboard.tokensUsedTitle": "Tokens Used",
    "dashboard.activeProjectsTitle": "Active Projects",
    "dashboard.brandVoicesTitle": "Brand Voices",
    "dashboard.generationMeta_one": "1 generation completed",
    "dashboard.generationMeta_other": "{count} generations completed",
    "dashboard.tokensAvailable": "{count} tokens available",
    "dashboard.projectMeta_one": "1 project currently active",
    "dashboard.projectMeta_other": "{count} projects active",
    "dashboard.brandVoiceMeta_one": "1 brand voice available",
    "dashboard.brandVoiceMeta_other": "{count} brand voices available",

    // Usage overview
    "dashboard.usageOverview": "Usage Overview",
    "dashboard.monthlyTokenUsage": "Monthly Token Usage",
    "dashboard.usageLabel": "Usage",
    "dashboard.inputTokens": "Input Tokens",
    "dashboard.inputTokensDesc": "Total input tokens processed this month.",
    "dashboard.outputTokens": "Output Tokens",
    "dashboard.outputTokensDesc": "Total output tokens generated this month.",
    "dashboard.tokens": "tokens",
    "dashboard.tokenWarning": "You are approaching your token limit. Consider upgrading your plan.",

    // Wallet
    "dashboard.recentWallet": "Recent Wallet Activity",
    "dashboard.noWalletTx": "No wallet transactions yet.",
    "dashboard.viewAllWallet": "View All Wallet Transactions",

    // Quick actions
    "dashboard.quickActionAdCopy": "Create Ad Copy",
    "dashboard.quickActionAdCopyDesc": "Generate engaging advertisements",
    "dashboard.quickActionProjects": "Manage Projects",
    "dashboard.quickActionProjectsDesc": "Organize your content campaigns",
    "dashboard.quickActionBrandVoice": "Brand Voice",
    "dashboard.quickActionBrandVoiceDesc": "Define your brand personality",
    "dashboard.open": "Open",
  },
  ar: {
    // Topbar
    "topbar.logout": "تسجيل الخروج",
    "topbar.langSwitch": "EN",

    // Sidebar
    "nav.dashboard": "لوحة التحكم",
    "nav.projects": "المشاريع",
    "nav.frontCloudAI": "الذكاء الاصطناعي",
    "nav.brandVoice": "صوت العلامة التجارية",
    "nav.aiAnalysis": "تحليل الذكاء الاصطناعي",
    "nav.wallet": "المحفظة",
    "nav.billing": "الفواتير",
    "nav.settings": "الإعدادات",
    "nav.tokenUsage": "استخدام الرموز",
    "nav.platformSubtitle": "منصة الذكاء الإبداعي",

    // Dashboard stat cards
    "dashboard.generationsTitle": "الإنشاءات هذا الشهر",
    "dashboard.tokensUsedTitle": "الرموز المستخدمة",
    "dashboard.activeProjectsTitle": "المشاريع النشطة",
    "dashboard.brandVoicesTitle": "أصوات العلامة التجارية",
    "dashboard.generationMeta_one": "تم إتمام إنشاء واحد",
    "dashboard.generationMeta_other": "تم إتمام {count} إنشاءات",
    "dashboard.tokensAvailable": "{count} رمز متاح",
    "dashboard.projectMeta_one": "مشروع واحد نشط حالياً",
    "dashboard.projectMeta_other": "{count} مشاريع نشطة",
    "dashboard.brandVoiceMeta_one": "صوت علامة تجارية واحد متاح",
    "dashboard.brandVoiceMeta_other": "{count} أصوات علامة تجارية متاحة",

    // Usage overview
    "dashboard.usageOverview": "نظرة عامة على الاستخدام",
    "dashboard.monthlyTokenUsage": "استخدام الرموز الشهري",
    "dashboard.usageLabel": "الاستخدام",
    "dashboard.inputTokens": "رموز الإدخال",
    "dashboard.inputTokensDesc": "إجمالي رموز الإدخال التي تمت معالجتها هذا الشهر.",
    "dashboard.outputTokens": "رموز الإخراج",
    "dashboard.outputTokensDesc": "إجمالي رموز الإخراج التي تم إنشاؤها هذا الشهر.",
    "dashboard.tokens": "رموز",
    "dashboard.tokenWarning": "أنت تقترب من حد الرموز الخاص بك. فكر في ترقية خطتك.",

    // Wallet
    "dashboard.recentWallet": "آخر نشاط المحفظة",
    "dashboard.noWalletTx": "لا توجد معاملات في المحفظة بعد.",
    "dashboard.viewAllWallet": "عرض جميع معاملات المحفظة",

    // Quick actions
    "dashboard.quickActionAdCopy": "إنشاء نسخة إعلانية",
    "dashboard.quickActionAdCopyDesc": "إنشاء إعلانات جذابة",
    "dashboard.quickActionProjects": "إدارة المشاريع",
    "dashboard.quickActionProjectsDesc": "نظّم حملات المحتوى الخاصة بك",
    "dashboard.quickActionBrandVoice": "صوت العلامة التجارية",
    "dashboard.quickActionBrandVoiceDesc": "حدّد شخصية علامتك التجارية",
    "dashboard.open": "فتح",
  },
} as const;

type TranslationKey = keyof typeof translations.en;

type LanguageContextType = {
  language: Language;
  isRTL: boolean;
  toggleLanguage: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextType | null>(null);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>("en");

  useEffect(() => {
    const stored = localStorage.getItem("creative.language") as Language | null;
    if (stored === "ar" || stored === "en") setLanguage(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    localStorage.setItem("creative.language", language);
  }, [language]);

  const toggleLanguage = () => setLanguage((l) => (l === "en" ? "ar" : "en"));

  const t = (key: TranslationKey, params?: Record<string, string | number>): string => {
    let str =
      (translations[language] as Record<string, string>)[key] ??
      (translations.en as Record<string, string>)[key] ??
      key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(`{${k}}`, String(v));
      }
    }
    return str;
  };

  return (
    <LanguageContext.Provider value={{ language, isRTL: language === "ar", toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
};
