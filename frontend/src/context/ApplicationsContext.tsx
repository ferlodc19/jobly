import { useEffect, useState, type ReactNode } from 'react';
import type { Application, ApplyMethod, ApplicationStatus } from '../types/jobly';
import { ApplicationsContext } from './ApplicationsContextObject';

const STORAGE_KEY = 'jobly_demo_applications';
const VALID_STATUSES: ApplicationStatus[] = ['sent', 'viewed', 'in_process', 'closed'];

function readApplications(): Application[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Application =>
      typeof item?.id === 'string' &&
      typeof item?.userId === 'string' &&
      typeof item?.jobId === 'string' &&
      typeof item?.createdAt === 'string' &&
      !Number.isNaN(Date.parse(item?.createdAt)) &&
      VALID_STATUSES.includes(item?.status) &&
      (item?.channel === 'quick' || item?.channel === 'external')
    );
  } catch {
    return [];
  }
}

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const [applications, setApplications] = useState<Application[]>(readApplications);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
    } catch {
      // La demo sigue funcionando en memoria si el navegador no permite guardar.
    }
  }, [applications]);

  function applyToJob(jobId: string, channel: ApplyMethod) {
    if (applications.some((application) => application.jobId === jobId)) return false;

    const application: Application = {
      id: `demo-${jobId}-${Date.now()}`,
      userId: 'demo-user',
      jobId,
      status: 'sent',
      createdAt: new Date().toISOString(),
      answers: [],
      channel,
    };
    setApplications((current) =>
      current.some((item) => item.jobId === jobId) ? current : [application, ...current]
    );
    return true;
  }

  function hasAppliedToJob(jobId: string) {
    return applications.some((application) => application.jobId === jobId);
  }

  return (
    <ApplicationsContext.Provider value={{ applications, applyToJob, hasAppliedToJob }}>
      {children}
    </ApplicationsContext.Provider>
  );
}
