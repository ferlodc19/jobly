import type { Application, ApplicationStatus } from '../types/jobly';
import type { JobApiDto, PaginatedResult } from '../types/api';
import { apiRequest, buildQueryString } from './apiClient';
import { toJobViewModel } from './jobMapper';

export interface ApplicationInput {
  attachProfileCv: boolean;
  phone?: string;
  coverLetter?: string;
}

export interface ApplicationsParams {
  page?: number;
  pageSize?: number;
}

interface ApplicationApiDto {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  createdAt: string;
  contactEmail: string;
  hasCvSnapshot: boolean;
  job: JobApiDto;
}

function mapApplication(dto: ApplicationApiDto): Application {
  return { ...dto, job: toJobViewModel(dto.job) };
}

export function getApplications(parameters: ApplicationsParams = {}) {
  return apiRequest<PaginatedResult<ApplicationApiDto>>(
    `api/jobs/applications${buildQueryString(parameters)}`
  ).then((page) => ({ ...page, items: page.items.map(mapApplication) }));
}

export function submitApplication(jobId: string, input: ApplicationInput) {
  return apiRequest<ApplicationApiDto>(`api/jobs/${encodeURIComponent(jobId)}/apply`, {
    method: 'POST',
    body: input,
  }).then(mapApplication);
}
