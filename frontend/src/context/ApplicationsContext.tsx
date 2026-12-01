import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Application } from '../types/jobly';
import { ApiError } from '../services/apiClient';
import { getApplications, submitApplication, type ApplicationInput } from '../services/applicationsApi';
import { ApplicationsContext } from './ApplicationsContextObject';
import { useAuth } from './useAuth';

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const { account, loading: authLoading } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [applicationsUserId, setApplicationsUserId] = useState<string | null>(null);
  const [settledUserId, setSettledUserId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const requestVersion = useRef(0);
  const currentApplications = useMemo(
    () => account && applicationsUserId === account.id ? applications : [],
    [account, applications, applicationsUserId]
  );

  const refreshApplications = useCallback(async () => {
    if (!account) return;
    const version = ++requestVersion.current;
    try {
      const firstPage = await getApplications({ page: 1, pageSize: 100 });
      const items = [...firstPage.items];
      for (let page = 2; items.length < firstPage.total; page += 1) {
        const nextPage = await getApplications({ page, pageSize: 100 });
        items.push(...nextPage.items);
      }
      if (requestVersion.current === version) {
        setApplications(items);
        setApplicationsUserId(account.id);
        setSettledUserId(account.id);
        setError('');
      }
    } catch (requestError) {
      if (requestVersion.current === version) {
        setSettledUserId(account.id);
        setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar tus postulaciones.');
      }
    }
  }, [account]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void Promise.resolve().then(() => active ? refreshApplications() : undefined);
    return () => {
      active = false;
      requestVersion.current += 1;
    };
  }, [authLoading, refreshApplications]);

  const applyToJob = useCallback(async (jobId: string, input: ApplicationInput) => {
    if (!account) throw new ApiError('Inicia sesión para postularte.', 401, 'unauthenticated');

    const createdApplication = await submitApplication(jobId, input);
    setApplications((current) => [
      createdApplication,
      ...current.filter((application) => application.jobId !== jobId),
    ]);
    setApplicationsUserId(account.id);
    setSettledUserId(account.id);
    setError('');
    void refreshApplications();
    return createdApplication;
  }, [account, refreshApplications]);

  const hasAppliedToJob = useCallback(
    (jobId: string) => currentApplications.some((application) => application.jobId === jobId),
    [currentApplications]
  );
  const clearError = useCallback(() => setError(''), []);

  return (
    <ApplicationsContext.Provider value={{
      applications: currentApplications,
      loading: authLoading || Boolean(account && settledUserId !== account.id),
      error,
      clearError,
      applyToJob,
      hasAppliedToJob,
      refreshApplications,
    }}>
      {children}
    </ApplicationsContext.Provider>
  );
}
