import type { Company, JobWithCompanyMeta, SalarySource } from './jobly';

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}

export interface JobSearchParams {
  q?: string;
  l?: string;
  modality?: 'presencial' | 'hibrido' | 'remoto';
  companyId?: string;
  status?: 'open' | 'closed';
  page?: number;
  pageSize?: number;
}

export interface JobCompanySummaryDto {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string | null;
  rating?: number | null;
  industry: string;
  hq: string;
  size: string;
}

export interface JobApiDto {
  id: string;
  title: string;
  location: string;
  company: JobCompanySummaryDto;
  modality: 'presencial' | 'hibrido' | 'remoto';
  salaryMin: number | null;
  salaryMax: number | null;
  salarySource: SalarySource;
  quickApply: boolean;
  externalUrl?: string | null;
  skills: string[];
  lookingFor: string[];
  responsibilities: string[];
  postedAt: string;
  status: 'open' | 'paused' | 'closed';
}

export type JobListingPage = PaginatedResult<JobWithCompanyMeta>;

export interface CompanySearchParams {
  q?: string;
  l?: string;
  page?: number;
  pageSize?: number;
}

export type CompanyApiDto = Omit<Company, 'logoUrl' | 'founded' | 'type' | 'website' | 'description'> & {
  logoUrl?: string | null;
  founded?: number | null;
  type?: string | null;
  website?: string | null;
  description?: string | null;
};

