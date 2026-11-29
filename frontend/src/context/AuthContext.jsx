import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { api, setUnauthorizedHandler } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Authenticated (valid cookie) but onboarding not finished: GET /profile 404s.
  const [profileMissing, setProfileMissing] = useState(false);
  // Shown on the login page after the backend ends the session (expired/invalid cookie).
  const [sessionNotice, setSessionNotice] = useState(null);
  const signedInRef = useRef(false);
  signedInRef.current = Boolean(user) || profileMissing;

  const checkAuth = useCallback(async () => {
    try {
      // Add a 4 second timeout guard so initial render is never blocked by a sleeping server
      const fetchPromise = api.getProfile();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Auth check timeout')), 4000)
      );

      const data = await Promise.race([fetchPromise, timeoutPromise]);
      if (data?.data) {
        setUser(data.data);
      } else {
        setUser(null);
      }
      setProfileMissing(false);
    } catch (err) {
      setUser(null);
      setProfileMissing(err?.status === 404);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Any authenticated request that comes back 401 ends the session, so the
  // user lands on the login page instead of a chat screen where nothing works.
  useEffect(() => {
    setUnauthorizedHandler((err) => {
      if (!signedInRef.current) return;
      setUser(null);
      setProfileMissing(false);
      setSessionNotice(err?.message || 'Your session has expired. Please log in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Revalidate when the tab regains focus so an idle, expired session is
  // noticed right away. Errors other than 401 (offline, cold server) are ignored.
  useEffect(() => {
    const revalidate = () => {
      if (document.visibilityState === 'visible' && signedInRef.current) {
        api.getProfile().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', revalidate);
    return () => document.removeEventListener('visibilitychange', revalidate);
  }, []);

  const login = async (credentials) => {
    const data = await api.login(credentials);
    setSessionNotice(null);
    await checkAuth();
    return data;
  };

  const register = async (data) => {
    const result = await api.register(data);
    setSessionNotice(null);
    return result;
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setProfileMissing(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, profileMissing, sessionNotice, login, register, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
