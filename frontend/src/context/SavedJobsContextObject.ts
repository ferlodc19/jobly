import { createContext } from 'react';
import type { JobWithCompanyMeta } from '../types/jobly';

export interface SavedJobsContextValue {
  savedIds: string[];
  savedJobs: JobWithCompanyMeta[];
  loading: boolean;
  error: string;
  pendingIds: string[];
  clearError: () => void;
  toggleSaveJob: (jobId: string) => Promise<void>;
  isJobSaved: (jobId: string) => boolean;
  refreshSavedJobs: () => Promise<void>;
}

export const SavedJobsContext = createContext<SavedJobsContextValue | undefined>(
  undefined
);
