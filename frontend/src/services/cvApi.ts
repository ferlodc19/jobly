import { apiRequest } from './apiClient';

export interface CvExperience {
  position: string;
  company: string;
  location: string | null;
  start: string;
  end: string | null;
  current: boolean;
  description: string | null;
}

export interface CvEducation {
  institution: string;
  program: string;
  start: string;
  end: string | null;
  description: string | null;
}

export interface CvProfile {
  title: string;
  summary: string;
  phone: string | null;
  skills: string[];
  experience: CvExperience[];
  education: CvEducation[];
  updatedAt: string;
}

export type CvProfileInput = Omit<CvProfile, 'updatedAt'>;

export const cvApi = {
  get: () => apiRequest<CvProfile | null>('/api/identity/cv'),
  save: (profile: CvProfileInput) =>
    apiRequest<CvProfile>('/api/identity/cv', { method: 'PUT', body: profile }),
};
