import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getSubscriptionTier } from '../data/configConstants';
import { DEFAULT_TIER_FEATURES, DEF_DEV_FLAGS, isSuperAdmin } from '../data/settingsConstants';
import {
  fetchRuntimeSettings,
  fetchUserPreferences,
  patchUserPreferences,
} from '../lib/settingsApi';
import { normalizeDevFlags, saveDevFlagsToStorage } from '../lib/devFlags';

const DEFAULT_PREFS = {
  rtkEnabled: false,
  cavemanEnabled: false,
  cavemanLevel: 'full',
  pushEnabled: true,
  apiBaseOverride: '',
};

const AppSettingsContext = createContext(null);

export function AppSettingsProvider({ session, children }) {
  const [tierFeatures, setTierFeatures] = useState(DEFAULT_TIER_FEATURES);
  const [devFlags, setDevFlags] = useState(DEF_DEV_FLAGS);
  const [preferences, setPreferences] = useState(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const tier = getSubscriptionTier(session);
  const isAdmin = isSuperAdmin(session?.user);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const runtime = await fetchRuntimeSettings();
      if (runtime.tierFeatures) setTierFeatures({ ...DEFAULT_TIER_FEATURES, ...runtime.tierFeatures });
      if (runtime.devFlags) {
        const normalized = normalizeDevFlags(runtime.devFlags);
        setDevFlags(normalized);
        saveDevFlagsToStorage(normalized);
      }
    } catch (e) {
      console.warn('[AppSettings] runtime load failed:', e);
      setError(e.message);
    }
    try {
      const { preferences: prefs } = await fetchUserPreferences();
      if (prefs) setPreferences({ ...DEFAULT_PREFS, ...prefs });
    } catch (e) {
      console.warn('[AppSettings] preferences load failed:', e);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const runtime = await fetchRuntimeSettings();
        if (!cancelled) {
          if (runtime.tierFeatures) setTierFeatures({ ...DEFAULT_TIER_FEATURES, ...runtime.tierFeatures });
          if (runtime.devFlags) {
            const normalized = normalizeDevFlags(runtime.devFlags);
            setDevFlags(normalized);
            saveDevFlagsToStorage(normalized);
          }
        }
      } catch (e) {
        console.warn('[AppSettings] runtime load failed:', e);
        if (!cancelled) setError(e.message);
      }
      try {
        const { preferences: prefs } = await fetchUserPreferences();
        if (!cancelled && prefs) setPreferences({ ...DEFAULT_PREFS, ...prefs });
      } catch (e) {
        console.warn('[AppSettings] preferences load failed:', e);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [session?.user?.id]);

  const featureBucket = useMemo(() => {
    if (isAdmin) return 'team';
    if (tier === 'team' || tier === 'pro') return 'team';
    return 'free';
  }, [tier, isAdmin]);

  const can = useCallback(
    (featureKey) => {
      if (isAdmin) return true;
      return !!tierFeatures[featureBucket]?.[featureKey];
    },
    [isAdmin, tierFeatures, featureBucket],
  );

  const savePreferences = useCallback(async (patch) => {
    const { preferences: next } = await patchUserPreferences(patch);
    setPreferences({ ...DEFAULT_PREFS, ...next });
    return next;
  }, []);

  const value = useMemo(
    () => ({
      tier,
      isAdmin,
      isFreeTier: tier === 'free' && !isAdmin,
      tierFeatures,
      devFlags,
      preferences,
      setPreferences,
      savePreferences,
      can,
      loading,
      error,
      refresh,
      featureBucket,
    }),
    [tier, isAdmin, tierFeatures, devFlags, preferences, savePreferences, can, loading, error, refresh, featureBucket],
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used within AppSettingsProvider');
  }
  return ctx;
}

/** @param {keyof typeof DEFAULT_TIER_FEATURES.free} featureKey */
export function useTierGate(featureKey) {
  const { can, loading } = useAppSettings();
  return { allowed: can(featureKey), loading };
}

export function useTierCapabilities() {
  const { can, isFreeTier, tier, isAdmin, loading } = useAppSettings();
  return {
    tier,
    isAdmin,
    isFreeTier,
    loading,
    canCustomizeStack: can('stackCustomize'),
    canGoldenPaths: can('goldenPaths'),
    canAyuArchitect: can('ayuArchitect'),
    canTagPills: can('stackCustomize'),
    canRunLlmTagPick: can('goldenPaths'),
    /** @deprecated use canRunLlmTagPick */
    canAiPick: can('goldenPaths'),
    canEnhanceIdea: can('ayuArchitect'),
    canMcp: can('mcpServer'),
    canPackHistory: can('packHistory'),
    can,
  };
}
