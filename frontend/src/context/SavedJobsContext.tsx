import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { SavedJobsContext } from './SavedJobsContextObject';
import { useAuth } from './useAuth';
import { ApiError } from '../services/apiClient';
import { getSavedJobs, removeSavedJob, saveJob } from '../services/savedJobsApi';
import type { JobWithCompanyMeta } from '../types/jobly';

const LEGACY_STORAGE_KEY = 'jobly_saved_job_ids';

export function SavedJobsProvider({ children }: { children: ReactNode }) {
  const { account, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [savedJobs, setSavedJobs] = useState<JobWithCompanyMeta[]>([]);
  const [savedJobsUserId, setSavedJobsUserId] = useState<string | null>(null);
  const [settledUserId, setSettledUserId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const pendingRef = useRef(new Set<string>());
  const legacyMigration = useRef<Promise<void> | null>(null);
  const requestVersion = useRef(0);
  const currentSavedJobs = account && savedJobsUserId === account.id ? savedJobs : [];
  const savedIds = currentSavedJobs.map((job) => job.id);

  const migrateLegacySavedJobs = useCallback(async () => {
    if (typeof window === 'undefined' || !window.localStorage.getItem(LEGACY_STORAGE_KEY)) return;
    if (!legacyMigration.current) {
      legacyMigration.current = (async () => {
        const rawIds = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        if (!rawIds) return;

        let legacyIds: unknown;
        try {
          legacyIds = JSON.parse(rawIds) as unknown;
        } catch {
          window.localStorage.removeItem(LEGACY_STORAGE_KEY);
          return;
        }

        if (Array.isArray(legacyIds)) {
          for (const id of legacyIds) {
            if (typeof id !== 'string' || id.length === 0) continue;
            try {
              await saveJob(id);
            } catch (migrationError) {
              if (!(migrationError instanceof ApiError && migrationError.status === 404)) throw migrationError;
            }
          }
        }
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      })().finally(() => { legacyMigration.current = null; });
    }
    await legacyMigration.current;
  }, []);

  const refreshSavedJobs = useCallback(async () => {
    if (!account) return;

    const version = ++requestVersion.current;
    try {
      await migrateLegacySavedJobs();
      const firstPage = await getSavedJobs({ page: 1, pageSize: 100 });
      const jobs = [...firstPage.items];
      for (let page = 2; jobs.length < firstPage.total; page += 1) {
        const nextPage = await getSavedJobs({ page, pageSize: 100 });
        jobs.push(...nextPage.items);
      }
      if (requestVersion.current === version) {
        setSavedJobs(jobs);
        setSavedJobsUserId(account.id);
        setSettledUserId(account.id);
        setError('');
      }
    } catch (requestError) {
      if (requestVersion.current === version) {
        setSettledUserId(account.id);
        if (requestError instanceof ApiError && requestError.status === 401) {
          setError('Tu sesión terminó. Inicia sesión para consultar tus empleos guardados.');
        } else {
          setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar tus empleos guardados.');
        }
      }
    }
  }, [account, migrateLegacySavedJobs]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void Promise.resolve().then(() => active ? refreshSavedJobs() : undefined);
    return () => {
      active = false;
      requestVersion.current += 1;
    };
  }, [authLoading, refreshSavedJobs]);

  const toggleSaveJob = useCallback(async (jobId: string) => {
    if (!account) {
      setError('Inicia sesión para guardar vacantes en tu cuenta.');
      navigate('/acceso');
      return;
    }
    if (pendingRef.current.has(jobId)) return;

    pendingRef.current.add(jobId);
    setPendingIds([...pendingRef.current]);
    setError('');
    try {
      if (savedIds.includes(jobId)) await removeSavedJob(jobId);
      else await saveJob(jobId);
      await refreshSavedJobs();
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setError('Tu sesión terminó. Inicia sesión para guardar vacantes.');
        navigate('/acceso');
      } else {
        setError(requestError instanceof Error ? requestError.message : 'No se pudo actualizar el empleo guardado.');
      }
    } finally {
      pendingRef.current.delete(jobId);
      setPendingIds([...pendingRef.current]);
    }
  }, [account, navigate, refreshSavedJobs, savedIds]);

  const clearError = useCallback(() => setError(''), []);
  const isJobSaved = useCallback((jobId: string) => savedIds.includes(jobId), [savedIds]);

  return (
    <SavedJobsContext.Provider value={{
      savedIds,
      savedJobs: currentSavedJobs,
      loading: authLoading || Boolean(account && settledUserId !== account.id),
      error,
      pendingIds,
      clearError,
      toggleSaveJob,
      isJobSaved,
      refreshSavedJobs,
    }}>
      {children}
    </SavedJobsContext.Provider>
  );
}
