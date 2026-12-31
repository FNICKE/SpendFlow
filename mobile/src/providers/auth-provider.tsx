import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import type { Session, User } from "@supabase/supabase-js";
import {
  DARK_COLORS,
  LIGHT_COLORS,
  type SpendFlowPalette,
} from "@/constants/theme";
import {
  isSupabaseConfigured,
  secureStorageAdapter,
  supabase,
} from "@/lib/supabase";
import type {
  Account,
  AccountBalanceStat,
  Category,
  Profile,
} from "@/types";

export type ThemeMode = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "spendflow-theme-mode";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  accounts: Account[];
  categories: Category[];
  balanceMap: Map<string, AccountBalanceStat>;
  totalBalance: number;
  needsMfa: boolean;
  isSuperAdmin: boolean;
  loading: boolean;
  dataLoading: boolean;
  dataError: string | null;
  themeMode: ThemeMode;
  isDark: boolean;
  colors: SpendFlowPalette;
  setThemeMode: (mode: ThemeMode) => void;
  refreshData: () => Promise<void>;
  refreshSessionState: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [needsMfa, setNeedsMfa] = useState(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [balanceMap, setBalanceMap] = useState<Map<string, AccountBalanceStat>>(
    () => new Map()
  );
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const isDark =
    themeMode === "system" ? systemScheme === "dark" : themeMode === "dark";
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void secureStorageAdapter.setItem(THEME_STORAGE_KEY, mode);
  }, []);

  // Load saved theme preference
  useEffect(() => {
    let active = true;
    void secureStorageAdapter.getItem(THEME_STORAGE_KEY).then((saved) => {
      if (!active) return;
      if (saved === "light" || saved === "dark" || saved === "system") {
        setThemeModeState(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const checkMfaStatus = useCallback(async (activeSession: Session | null) => {
    if (!activeSession || !isSupabaseConfigured) {
      setNeedsMfa(false);
      return false;
    }
    try {
      const { data } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const pending =
        data?.nextLevel === "aal2" && data?.currentLevel !== "aal2";
      setNeedsMfa(pending);
      return pending;
    } catch {
      setNeedsMfa(false);
      return false;
    }
  }, []);

  const clearUserData = useCallback(() => {
    setProfile(null);
    setAccounts([]);
    setCategories([]);
    setBalanceMap(new Map());
    setDataError(null);
  }, []);

  const loadUserData = useCallback(
    async (activeUser: User | null, mfaPending: boolean) => {
      if (!activeUser || mfaPending || !isSupabaseConfigured) {
        if (!activeUser) clearUserData();
        return;
      }
      setDataLoading(true);
      setDataError(null);
      try {
        const [profileRes, accountsRes, categoriesRes, balancesRes] =
          await Promise.all([
            supabase
              .from("profiles")
              .select("*")
              .eq("id", activeUser.id)
              .single(),
            supabase
              .from("accounts")
              .select("*")
              .eq("user_id", activeUser.id)
              .order("created_at", { ascending: true }),
            supabase
              .from("categories")
              .select("*")
              .eq("user_id", activeUser.id)
              .order("type", { ascending: true })
              .order("name", { ascending: true }),
            supabase.rpc("get_account_balances"),
          ]);

        if (profileRes.error && profileRes.error.code !== "PGRST116") {
          setDataError(profileRes.error.message);
        } else if (accountsRes.error) {
          setDataError(accountsRes.error.message);
        } else if (categoriesRes.error) {
          setDataError(categoriesRes.error.message);
        } else if (balancesRes.error) {
          setDataError(balancesRes.error.message);
        }

        const fallbackProfile: Profile = {
          id: activeUser.id,
          email: activeUser.email ?? null,
          full_name:
            (activeUser.user_metadata?.full_name as string | undefined) ??
            activeUser.email?.split("@")[0] ??
            "User",
          role: "user",
          currency:
            (activeUser.user_metadata?.currency as Profile["currency"]) ?? "INR",
          month_start_day: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        setProfile((profileRes.data as Profile | null) ?? fallbackProfile);
        setAccounts((accountsRes.data as Account[] | null) ?? []);
        setCategories((categoriesRes.data as Category[] | null) ?? []);

        const nextBalances = new Map<string, AccountBalanceStat>();
        for (const row of (balancesRes.data ?? []) as {
          account_id: string;
          tx_count: number | string;
          current_balance: number | string;
        }[]) {
          nextBalances.set(row.account_id, {
            account_id: row.account_id,
            tx_count: Number(row.tx_count ?? 0),
            current_balance: Number(row.current_balance ?? 0),
          });
        }
        setBalanceMap(nextBalances);
      } catch (err) {
        setDataError(
          err instanceof Error ? err.message : "Failed to load account data."
        );
      } finally {
        setDataLoading(false);
      }
    },
    [clearUserData]
  );

  // Initial session hydration + listener
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let mounted = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      const pending = await checkMfaStatus(nextSession);
      if (!mounted) return;
      await loadUserData(nextSession?.user ?? null, pending);
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        const pending = await checkMfaStatus(nextSession);
        if (!mounted) return;
        await loadUserData(nextSession?.user ?? null, pending);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [checkMfaStatus, loadUserData]);

  const refreshData = useCallback(async () => {
    await loadUserData(session?.user ?? null, needsMfa);
  }, [loadUserData, session?.user, needsMfa]);

  const refreshSessionState = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const nextSession = data.session ?? null;
    setSession(nextSession);
    const pending = await checkMfaStatus(nextSession);
    await loadUserData(nextSession?.user ?? null, pending);
  }, [checkMfaStatus, loadUserData]);

  const signOut = useCallback(async () => {
    const currentUserId = session?.user?.id;
    try {
      if (currentUserId) {
        await secureStorageAdapter.removeItem(
          `spendflow-assistant-history:${currentUserId}`
        );
      }
      await supabase.auth.signOut();
    } finally {
      setSession(null);
      setNeedsMfa(false);
      clearUserData();
    }
  }, [session?.user?.id, clearUserData]);

  const totalBalance = useMemo(() => {
    return accounts.reduce((sum, acc) => {
      const stat = balanceMap.get(acc.id);
      return sum + (stat?.current_balance ?? Number(acc.opening_balance));
    }, 0);
  }, [accounts, balanceMap]);

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    profile,
    accounts,
    categories,
    balanceMap,
    totalBalance,
    needsMfa,
    isSuperAdmin: profile?.role === "super_admin",
    loading,
    dataLoading,
    dataError,
    themeMode,
    isDark,
    colors,
    setThemeMode,
    refreshData,
    refreshSessionState,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
