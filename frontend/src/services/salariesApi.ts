import { apiRequest, buildQueryString } from './apiClient';

export type SalaryPeriod = 'monthly' | 'annual';
export interface SalaryReport {
  id: string;
  companyId: string;
  jobTitle: string;
  location: string;
  yearsExperience: string;
  basePay: number;
  additionalCompensation: number;
  period: SalaryPeriod;
  totalCompensation: number;
  reportedAt: string;
}
export interface SalarySearchResult {
  items: SalaryReport[];
  summary: { min: number; avg: number; max: number; count: number };
  period: SalaryPeriod;
}
export interface SalarySearchParams {
  q?: string;
  location?: string;
  companyId?: string;
  period?: SalaryPeriod;
}
export interface CreateSalaryInput {
  companyId: string;
  jobTitle: string;
  location: string;
  yearsExperience: string;
  basePay: number;
  additionalCompensation: number;
  period: SalaryPeriod;
}

export const salariesApi = {
  list: (params: SalarySearchParams = {}) => apiRequest<SalarySearchResult>(`api/salaries${buildQueryString(params)}`),
  create: (input: CreateSalaryInput) => apiRequest<{ id: string; status: 'pending'; message: string }>('api/salaries', { method: 'POST', body: input }),
  pending: () => apiRequest<SalaryReport[]>('api/salaries/pending'),
  moderate: (id: string, status: 'approved' | 'rejected') => apiRequest<{ id: string; status: string }>(`api/salaries/${encodeURIComponent(id)}/moderation`, { method: 'PATCH', body: { status } }),
};
