'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchCurrentUser, LoginResponse, loginCore, logoutCore, refreshCore } from './core-api';

const SESSION_EVENT = 'sim-klinik-session-change';

function notifyTabs(action: 'login' | 'logout') {
  try {
    localStorage.setItem(SESSION_EVENT, JSON.stringify([action, performance.timeOrigin + performance.now()]));
  } catch { /* Storage can be disabled. */ }
}

export function useCoreSession() {
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [restoring, setRestoring] = useState(true);
  const generation = useRef(0);

  useEffect(() => {
    try { localStorage.removeItem('sim_klinik_access_token'); } catch { /* Storage can be disabled. */ }
    async function restore() {
      const request = ++generation.current;
      try {
        const data = await refreshCore();
        if (request === generation.current) setSession(data);
      } catch {
        if (request === generation.current) setSession(null);
      } finally {
        if (request === generation.current) setRestoring(false);
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key !== SESSION_EVENT || !event.newValue) return;
      let action: unknown;
      try { [action] = JSON.parse(event.newValue); } catch { return; }
      if (action !== 'login' && action !== 'logout') return;
      generation.current += 1;
      setSession(null);
      setRestoring(action === 'login');
      if (action === 'login') void restore();
    }
    window.addEventListener('storage', onStorage);
    void restore();
    return () => {
      generation.current += 1;
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const activeSession = session;
    const request = generation.current;
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    let checking = false;
    const expiresAt = Date.now() + session.expiresIn * 1000;
    const isCurrent = () => active && request === generation.current;

    async function refresh() {
      if (!isCurrent()) return;
      try {
        const data = await refreshCore();
        if (isCurrent()) setSession(data);
      } catch {
        if (!isCurrent()) return;
        if (Date.now() >= expiresAt) setSession(null);
        else timeout = setTimeout(refresh, 15_000);
      }
    }

    async function checkContext() {
      if (!isCurrent() || checking || document.visibilityState !== 'visible') return;
      checking = true;
      try {
        const user = await fetchCurrentUser(activeSession.accessToken);
        if (user?.role.code === activeSession.user.roleCode) return;
      } catch {
        // A transient network failure is not evidence that the authorization changed.
        return;
      } finally {
        checking = false;
      }
      if (!isCurrent()) return;
      const replacement = ++generation.current;
      setSession(null);
      try {
        const data = await refreshCore();
        if (replacement === generation.current) setSession(data);
      } catch { /* A failed context check leaves the dashboard signed out. */ }
    }

    timeout = setTimeout(refresh, Math.max(0, session.expiresIn - 60) * 1000);
    const interval = setInterval(checkContext, 30_000);
    document.addEventListener('visibilitychange', checkContext);
    return () => {
      active = false;
      clearTimeout(timeout);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', checkContext);
    };
  }, [session]);

  return {
    session,
    restoring,
    async login(username: string, password: string) {
      const request = ++generation.current;
      setRestoring(false);
      const data = await loginCore(username, password);
      if (request === generation.current) {
        setSession(data);
        notifyTabs('login');
      }
    },
    async logout() {
      const request = ++generation.current;
      setSession(null);
      setRestoring(true);
      try {
        await logoutCore();
        notifyTabs('logout');
      } finally {
        if (request === generation.current) setRestoring(false);
      }
    },
  };
}
