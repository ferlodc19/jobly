import { createContext } from 'react';
import type { Application } from '../types/jobly';
import type { ApplicationInput } from '../services/applicationsApi';

export interface ApplicationsContextValue {
  applications: Application[];
  loading: boolean;
  error: string;
  clearError: () => void;
  applyToJob: (jobId: string, input: ApplicationInput) => Promise<Application>;
  hasAppliedToJob: (jobId: string) => boolean;
  refreshApplications: () => Promise<void>;
}

export const ApplicationsContext = createContext<ApplicationsContextValue | undefined>(undefined);
