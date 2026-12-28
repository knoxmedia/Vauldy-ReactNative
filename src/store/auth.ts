import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SessionUserInfo, UserRole } from "@/api/types";
import { loginLocale, matchLocale, deviceLocale, type Locale } from "@/i18n/locale";

type AuthState = {
  token: string | null;
  username: string | null;
  role: UserRole | null;
  canPlay: boolean | null;
  canDownload: boolean;
  avatarUrl: string | null;
  localLanguage: Locale | null;
  manual: boolean;
  uiLocale: Locale | null;
  accountLocale: Locale | null;
  chooseLanguage: (locale: Locale) => void;
  signIn: (token: string, profile: SessionUserInfo) => void;
  clearSession: () => void;
};

const signedOut = {
  token: null,
  username: null,
  role: null,
  canPlay: null,
  canDownload: false,
  avatarUrl: null,
  manual: false,
  uiLocale: null,
  accountLocale: null,
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      ...signedOut,
      localLanguage: null,
      chooseLanguage: (locale) =>
        set((s) => (s.token ? { uiLocale: locale } : { localLanguage: locale, manual: true })),
      signIn: (token, user) =>
        set((s) => ({
          token,
          username: user.username,
          role: user.role,
          canPlay: user.can_play ?? null,
          canDownload: !!user.can_download,
          avatarUrl: user.avatar_url ?? null,
          manual: false,
          accountLocale: matchLocale(user.ui_locale),
          uiLocale: loginLocale(s.manual, s.localLanguage ?? deviceLocale(), user.ui_locale),
        })),
      clearSession: () => set(signedOut),
    }),
    {
      name: "vauldy-auth",
      storage: createJSONStorage(() => AsyncStorage),
      // A choice on the sign-in form applies to this attempt, including password retries.
      partialize: ({ manual, chooseLanguage, signIn, clearSession, ...session }) => session,
    },
  ),
);
