import { apiRequest } from './apiClient';

export interface Account {
  id: string;
  name: string;
  email: string;
  role?: 'user' | 'moderator' | 'admin';
}

export interface RegisterAccountInput {
  name: string;
  email: string;
  password: string;
  legalConsent: boolean;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AccountProfileInput {
  name: string;
  email: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

interface MessageResponse {
  message: string;
}

export const authApi = {
  register: (input: RegisterAccountInput) =>
    apiRequest<Account>('/api/identity/register', { method: 'POST', body: input }),
  login: (input: LoginInput) =>
    apiRequest<Account>('/api/identity/login', { method: 'POST', body: input }),
  forgotPassword: (input: ForgotPasswordInput) =>
    apiRequest<MessageResponse>('/api/identity/password/forgot', { method: 'POST', body: input }),
  resetPassword: (input: ResetPasswordInput) =>
    apiRequest<MessageResponse>('/api/identity/password/reset', { method: 'POST', body: input }),
  me: () => apiRequest<Account>('/api/identity/me'),
  updateProfile: (input: AccountProfileInput) =>
    apiRequest<Account>('/api/identity/profile', { method: 'PUT', body: input }),
  logout: () => apiRequest<void>('/api/identity/logout', { method: 'POST' }),
};
