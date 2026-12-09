import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { authApi, type AuthUser } from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (
    name: string,
    email: string,
    password: string,
    confirmPassword: string
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const requestSeqRef = useRef(0);

  const refreshSession = useCallback(async (): Promise<AuthUser | null> => {
    const seq = ++requestSeqRef.current;
    try {
      const res = await authApi.me();
      if (seq !== requestSeqRef.current) return null;
      setUser(res.data.user);
      return res.data.user;
    } catch {
      if (seq !== requestSeqRef.current) return null;
      setUser(null);
      return null;
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const seq = ++requestSeqRef.current;
    const res = await authApi.login({ email, password });
    if (seq === requestSeqRef.current) {
      setUser(res.data.user);
      setLoading(false);
    }
    return res.data.user;
  }, []);

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      confirmPassword: string
    ): Promise<AuthUser> => {
      const seq = ++requestSeqRef.current;
      const res = await authApi.register({ name, email, password, confirmPassword });
      if (seq === requestSeqRef.current) {
        setUser(res.data.user);
        setLoading(false);
      }
      return res.data.user;
    },
    []
  );

  const logout = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    try {
      await authApi.logout();
    } finally {
      if (seq === requestSeqRef.current) {
        setUser(null);
        setLoading(false);
      }
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
