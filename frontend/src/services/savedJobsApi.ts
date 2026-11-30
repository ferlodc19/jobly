import type { JobApiDto, JobListingPage, PaginatedResult } from '../types/api';
import { apiRequest, buildQueryString } from './apiClient';
import { toJobViewModel } from './jobMapper';

export interface SavedJobsParams {
  page?: number;
  pageSize?: number;
}

export function getSavedJobs(parameters: SavedJobsParams = {}) {
  return apiRequest<PaginatedResult<JobApiDto>>(`api/jobs/saved${buildQueryString(parameters)}`)
    .then((page): JobListingPage => ({ ...page, items: page.items.map(toJobViewModel) }));
}

export function saveJob(jobId: string) {
  return apiRequest<void>(`api/jobs/${encodeURIComponent(jobId)}/saved`, { method: 'PUT' });
}

export function removeSavedJob(jobId: string) {
  return apiRequest<void>(`api/jobs/${encodeURIComponent(jobId)}/saved`, { method: 'DELETE' });
}
