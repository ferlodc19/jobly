import { createContext } from 'react';
import type { Application, ApplyMethod } from '../types/jobly';

export interface ApplicationsContextValue {
  applications: Application[];
  applyToJob: (jobId: string, channel: ApplyMethod) => boolean;
  hasAppliedToJob: (jobId: string) => boolean;
}

export const ApplicationsContext = createContext<ApplicationsContextValue | undefined>(undefined);
