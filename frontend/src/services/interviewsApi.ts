import { apiRequest } from './apiClient';

export type InterviewOutcomeApi = 'accepted' | 'declined' | 'no_offer';
export type InterviewExperienceApi = 'positive' | 'neutral' | 'negative';
export type InterviewDifficultyApi = 'easy' | 'medium' | 'hard';
export interface InterviewQuestionApi { question: string; suggestedAnswer?: string }
export interface InterviewReport {
  id: string;
  jobTitle: string;
  location: string;
  date: string;
  outcome: InterviewOutcomeApi;
  experience: InterviewExperienceApi;
  difficulty: InterviewDifficultyApi;
  source: string;
  description: string;
  questions: InterviewQuestionApi[];
}
export interface InterviewSummaryApi {
  count: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  acceptedPct: number;
  declinedPct: number;
  noOfferPct: number;
  averageDifficulty: number;
}
export interface InterviewSearchResult { items: InterviewReport[]; summary: InterviewSummaryApi }
export type CreateInterviewInput = Omit<InterviewReport, 'id'>;

export const interviewsApi = {
  list: (companyId: string) => apiRequest<InterviewSearchResult>(`api/reviews/companies/${encodeURIComponent(companyId)}/interviews`),
  create: (companyId: string, input: CreateInterviewInput) => apiRequest<{ id: string; status: 'pending'; message: string }>(`api/reviews/companies/${encodeURIComponent(companyId)}/interviews`, { method: 'POST', body: input }),
  pending: () => apiRequest<InterviewReport[]>('api/reviews/pending/interviews'),
  moderate: (id: string, status: 'approved' | 'rejected') => apiRequest<{ id: string; status: string }>(`api/reviews/interviews/${encodeURIComponent(id)}/moderation`, { method: 'PATCH', body: { status } }),
};
