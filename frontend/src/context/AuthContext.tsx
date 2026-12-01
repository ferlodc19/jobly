import { createContext } from 'react';
import type { Account, LoginInput, ProfileNameInput, RegisterAccountInput, ResetPasswordInput } from '../services/authApi';

export interface AuthContextValue {
  account: Account | null;
  loading: boolean;
  register: (input: RegisterAccountInput) => Promise<Account>;
  login: (input: LoginInput) => Promise<Account>;
  updateProfileName: (input: ProfileNameInput) => Promise<Account>;
  refreshAccount: () => Promise<Account>;
  resetPassword: (input: ResetPasswordInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
