import { ApiError, apiRequest } from './apiClient';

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
  fullName: string;
  email: string;
  title: string;
  summary: string;
  location: string | null;
  phone: string | null;
  skills: string[];
  experience: CvExperience[];
  education: CvEducation[];
  updatedAt: string;
}

export type CvProfileInput = Pick<CvProfile, 'fullName' | 'title' | 'summary' | 'location' | 'phone' | 'skills' | 'experience' | 'education'>;

export const cvApi = {
  get: async () => {
    try {
      return await apiRequest<CvProfile>('/api/identity/cv');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CV_NOT_FOUND') return null;
      throw error;
    }
  },
  save: (profile: CvProfileInput) =>
    apiRequest<CvProfile>('/api/identity/cv', { method: 'PUT', body: profile }),
};
