import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { config } from '@/constants/config';
import { resetDb } from '@/services/demo/db';
import { useToast } from '@/contexts/ToastContext';

interface DemoModeContextValue {
  isDemo: boolean;
  /** True when the app is running on the local seeded database. */
  showDemoBadge: boolean;
  resetDemoData: () => Promise<void>;
  isResetting: boolean;
}

const DemoModeContext = createContext<DemoModeContextValue | null>(null);

export function DemoModeProvider({ children }: { children: React.ReactNode }) {
  const isDemo = config.isDemo;
  const [isResetting, setIsResetting] = useState(false);
  const queryClient = useQueryClient();
  const { success } = useToast();

  const resetDemoData = useCallback(async () => {
    setIsResetting(true);
    try {
      resetDb();
      queryClient.clear();
      window.dispatchEvent(new Event('rewear:session-changed'));
      success('Demo data reset', 'The sample wardrobe, listings and activity have been restored.');
    } finally {
      setIsResetting(false);
    }
  }, [queryClient, success]);

  const value = useMemo(
    () => ({ isDemo, showDemoBadge: isDemo, resetDemoData, isResetting }),
    [isDemo, resetDemoData, isResetting],
  );

  return <DemoModeContext.Provider value={value}>{children}</DemoModeContext.Provider>;
}

export function useDemoMode() {
  const context = useContext(DemoModeContext);
  if (!context) throw new Error('useDemoMode must be used inside <DemoModeProvider>');
  return context;
}
