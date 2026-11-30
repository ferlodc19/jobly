import type { JobApiDto, JobListingPage, JobSearchParams, PaginatedResult } from '../types/api';
import { apiRequest, buildQueryString } from './apiClient';
import { toJobViewModel } from './jobMapper';

export function getJobs(parameters: JobSearchParams = {}) {
  return apiRequest<PaginatedResult<JobApiDto>>(`api/jobs${buildQueryString(parameters)}`)
    .then((page): JobListingPage => ({ ...page, items: page.items.map(toJobViewModel) }));
}

export function getJob(jobId: string) {
  return apiRequest<JobApiDto>(`api/jobs/${encodeURIComponent(jobId)}`).then(toJobViewModel);
}
