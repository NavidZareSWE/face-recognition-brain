/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  EMPTY_USER,
  STORAGE_KEY,
  clearSession,
  readSession,
  writeSession,
} from "../src/utils/session";

export const AppContext = createContext();

const AppContextProvider = (props) => {
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

  // Passing the function itself (not readSession()) makes this a lazy
  // initializer: React calls it once, before the first render commits.
  // Loading the session in an effect instead would render one frame with an
  // empty user, and RequireAuth would redirect away from /home before the
  // effect ever ran.
  // https://react.dev/reference/react/useState#avoiding-recreating-the-initial-state
  const [user, setUser] = useState(readSession);

  const navigate = useNavigate();

  // Mirror every user change back to storage, so the entries counter that
  // MainApp updates after each scan survives a refresh too.
  useEffect(() => {
    writeSession(user);
  }, [user]);

  const loadUser = useCallback((data) => {
    setUser({
      id: data.id,
      name: data.name,
      email: data.email,
      entries: Number(data.entries) || 0,
      joined: data.joined,
    });
  }, []);

  const signOut = useCallback(() => {
    setUser(EMPTY_USER);
    clearSession();
    navigate("/signin");
  }, [navigate]);

  /**
   * Re-reads the profile from the server and adopts it.
   *
   * This is what makes the scan counter self-correcting: the number shown is
   * whatever the database says, so a POST /image that never landed is repaired
   * on the next read instead of drifting permanently.
   *
   * Uses plain fetch rather than apiFetch on purpose - apiFetch raises a toast
   * on failure, and a background revalidation should stay silent. Only a
   * definitive 404 clears the session; a 500 or a dropped connection leaves the
   * cached user alone so a backend blip doesn't sign everyone out.
   */
  const refreshUser = useCallback(
    async (signal) => {
      const cached = readSession();
      if (!cached.id || !BACKEND_URL) return;

      try {
        const res = await fetch(`${BACKEND_URL}/profile/${cached.id}`, {
          signal,
          cache: "no-store",
        });

        if (res.status === 404) {
          setUser(EMPTY_USER);
          clearSession();
          return;
        }
        if (!res.ok) return;

        const fresh = await res.json();
        if (fresh?.id) loadUser(fresh);
      } catch {
        // Aborted or offline - keep the cached session.
      }
    },
    [BACKEND_URL, loadUser]
  );

  // One revalidation on mount: the cached copy can be stale (entries changed
  // on another device) or point at an account that no longer exists.
  useEffect(() => {
    const controller = new AbortController();
    // refreshUser is async: any state update happens after the network round
    // trip has resolved, not synchronously inside this effect.
    (async () => {
      await refreshUser(controller.signal);
    })();
    return () => controller.abort();
  }, [refreshUser]);

  // Keep tabs in sync. The storage event fires only in *other* tabs, so
  // signing out in one signs out the rest without risking a write loop here.
  // https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== STORAGE_KEY) return;
      setUser(readSession());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = {
    navigate,
    BACKEND_URL,
    user,
    setUser,
    loadUser,
    signOut,
    refreshUser,
  };

  return (
    <AppContext.Provider value={value}>{props.children}</AppContext.Provider>
  );
};

export default AppContextProvider;
