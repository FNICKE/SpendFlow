import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { useWindowDimensions } from "react-native";

export const WIDE_BREAKPOINT = 900;

interface NavContextValue {
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  addTxOpen: boolean;
  openAddTx: () => void;
  closeAddTx: () => void;
  isWideLayout: boolean;
}

const NavContext = createContext<NavContextValue | null>(null);

export function NavProvider({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const isWideLayout = width >= WIDE_BREAKPOINT;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const toggleDrawer = useCallback(() => setDrawerOpen((prev) => !prev), []);

  const openAddTx = useCallback(() => {
    setDrawerOpen(false);
    setAddTxOpen(true);
  }, []);
  const closeAddTx = useCallback(() => setAddTxOpen(false), []);

  const value = useMemo<NavContextValue>(
    () => ({
      drawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addTxOpen,
      openAddTx,
      closeAddTx,
      isWideLayout,
    }),
    [
      drawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addTxOpen,
      openAddTx,
      closeAddTx,
      isWideLayout,
    ]
  );

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useNav(): NavContextValue {
  const ctx = useContext(NavContext);
  if (!ctx) {
    throw new Error("useNav must be used inside NavProvider");
  }
  return ctx;
}
