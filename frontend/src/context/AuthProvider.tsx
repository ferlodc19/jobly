import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AuthContext } from './AuthContext';
import { authApi, type Account, type LoginInput, type ProfileNameInput, type RegisterAccountInput, type ResetPasswordInput } from '../services/authApi';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const authRevision = useRef(0);

  useEffect(() => {
    let active = true;
    const initialRevision = authRevision.current;
    authApi.me()
      .then((currentAccount) => { if (active && initialRevision === authRevision.current) setAccount(currentAccount); })
      .catch(() => { if (active && initialRevision === authRevision.current) setAccount(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const register = useCallback(async (input: RegisterAccountInput) => {
    authRevision.current += 1;
    const createdAccount = await authApi.register(input);
    setAccount(createdAccount);
    return createdAccount;
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    authRevision.current += 1;
    const signedInAccount = await authApi.login(input);
    setAccount(signedInAccount);
    return signedInAccount;
  }, []);

  const updateProfileName = useCallback(async (input: ProfileNameInput) => {
    const updatedAccount = await authApi.updateProfileName(input);
    setAccount(updatedAccount);
    return updatedAccount;
  }, []);

  const refreshAccount = useCallback(async () => {
    const currentAccount = await authApi.me();
    setAccount(currentAccount);
    return currentAccount;
  }, []);

  const resetPassword = useCallback(async (input: ResetPasswordInput) => {
    authRevision.current += 1;
    await authApi.resetPassword(input);
    setAccount(null);
  }, []);

  const logout = useCallback(async () => {
    authRevision.current += 1;
    await authApi.logout();
    setAccount(null);
  }, []);

  const value = useMemo(() => ({ account, loading, register, login, updateProfileName, refreshAccount, resetPassword, logout }), [account, loading, register, login, updateProfileName, refreshAccount, resetPassword, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
