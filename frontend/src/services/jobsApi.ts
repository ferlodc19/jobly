import type { JobApiDto, JobListingPage, JobSearchParams, PaginatedResult } from '../types/api';
import { apiRequest, buildQueryString } from './apiClient';
import { toJobViewModel } from './jobMapper';

export interface CreateJobInput {
  title: string;
  location: string;
  modality: 'presencial' | 'hibrido' | 'remoto';
  salaryMin: number | null;
  salaryMax: number | null;
  skills: string[];
  lookingFor: string[];
  responsibilities: string[];
}

export interface ManagedJob {
  job: ReturnType<typeof toJobViewModel>;
  applicationsCount: number;
}

export type CandidateCvSnapshot = {
  fullName?: string;
  email?: string;
  title?: string;
  summary?: string;
  location?: string | null;
  phone?: string | null;
  skills?: string[];
  experience?: { position?: string; company?: string; location?: string | null; start?: string; end?: string | null; current?: boolean; description?: string | null }[];
  education?: { institution?: string; program?: string; start?: string; end?: string | null; description?: string | null }[];
};

export interface ManagedApplication {
  id: string;
  status: string;
  appliedAt: string;
  contactEmail: string;
  contactPhone: string | null;
  coverLetter: string | null;
  cvSnapshot: CandidateCvSnapshot | null;
}

export function getJobs(parameters: JobSearchParams = {}) {
  return apiRequest<PaginatedResult<JobApiDto>>(`api/jobs${buildQueryString(parameters)}`)
    .then((page): JobListingPage => ({ ...page, items: page.items.map(toJobViewModel) }));
}

export function getJob(jobId: string) {
  return apiRequest<JobApiDto>(`api/jobs/${encodeURIComponent(jobId)}`).then(toJobViewModel);
}

export function createJob(input: CreateJobInput) {
  return apiRequest<JobApiDto>('api/jobs', { method: 'POST', body: input }).then(toJobViewModel);
}

export function getManagedJobs() {
  return apiRequest<{ job: JobApiDto; applicationsCount: number }[]>('api/jobs/manage')
    .then((items) => items.map((item) => ({ ...item, job: toJobViewModel(item.job) })));
}

export function updateJobStatus(jobId: string, status: 'open' | 'paused' | 'closed') {
  return apiRequest<{ id: string; status: string }>(`api/jobs/${encodeURIComponent(jobId)}/status`, {
    method: 'PATCH', body: { status },
  });
}

export function getManagedApplications(jobId: string) {
  return apiRequest<ManagedApplication[]>(`api/jobs/${encodeURIComponent(jobId)}/applications`);
}

export function updateApplicationStatus(jobId: string, applicationId: string, status: 'submitted' | 'reviewing' | 'interview' | 'rejected' | 'hired') {
  return apiRequest<{ id: string; status: string }>(`api/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}/status`, {
    method: 'PATCH', body: { status },
  });
}
