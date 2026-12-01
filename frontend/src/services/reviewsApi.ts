import type { BusinessOutlook, EmploymentStatus, Review } from '../types/jobly';
import type { PaginatedResult } from '../types/api';
import { apiRequest, buildQueryString } from './apiClient';

export interface ReviewView extends Review {
  companyName: string;
  companySlug: string;
  userVoted: boolean;
}

export type ReviewModerationStatus = 'approved' | 'rejected';

export interface ReviewSearchParams {
  companyId: string;
  page?: number;
  pageSize?: number;
}

export interface ReviewInput {
  companyId: string;
  rating: number;
  title: string;
  pros: string;
  cons: string;
  jobTitle: string;
  location: string;
  employmentStatus: EmploymentStatus;
  recommends: boolean;
  approvesCeo: boolean;
  outlook: BusinessOutlook;
}

export type ReviewPageResult = PaginatedResult<ReviewView>;

export const reviewsApi = {
  byCompany: (parameters: ReviewSearchParams) =>
    apiRequest<ReviewPageResult>(`api/reviews${buildQueryString(parameters)}`),
  mine: (page = 1, pageSize = 100) =>
    apiRequest<PaginatedResult<ReviewView>>(`api/reviews/mine${buildQueryString({ page, pageSize })}`),
  create: (review: ReviewInput) => apiRequest<ReviewView>('api/reviews', { method: 'POST', body: review }),
  toggleHelpful: (reviewId: string) => apiRequest<{ helpfulCount: number; userVoted: boolean }>(`api/reviews/${encodeURIComponent(reviewId)}/helpful`, { method: 'POST' }),
  pending: () => apiRequest<ReviewView[]>('api/reviews/pending'),
  moderate: (reviewId: string, status: ReviewModerationStatus) => apiRequest<{ id: string; status: ReviewModerationStatus }>(`api/reviews/${encodeURIComponent(reviewId)}/moderation`, { method: 'PATCH', body: { status } }),
};
