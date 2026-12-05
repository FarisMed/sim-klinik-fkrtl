'use client';

import { useEffect, useState } from 'react';
import { LoginResponse, loginCore, logoutCore, refreshCore } from './core-api';

export function useCoreSession() {
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    let active = true;
    // Remove credentials saved by versions that accepted pasted access tokens.
    try { window.localStorage.removeItem('sim_klinik_access_token'); } catch { /* Storage can be disabled. */ }
    void refreshCore()
      .then((data) => { if (active) setSession(data); })
      .catch(() => { if (active) setSession(null); })
      .finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session) return;

    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    const expiresAt = Date.now() + session.expiresIn * 1000;
    const refresh = async () => {
      try {
        const data = await refreshCore();
        if (active) setSession(data);
      } catch {
        if (!active) return;
        if (Date.now() >= expiresAt) setSession(null);
        else timeout = setTimeout(refresh, 15_000);
      }
    };
    timeout = setTimeout(refresh, Math.max(0, session.expiresIn - 60) * 1000);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [session]);

  return {
    session,
    restoring,
    async login(username: string, password: string) {
      setSession(await loginCore(username, password));
    },
    async logout() {
      await logoutCore();
      setSession(null);
    },
  };
}
