import { useContext } from 'react';
import { ApplicationsContext } from './ApplicationsContextObject';

export function useApplications() {
  const context = useContext(ApplicationsContext);
  if (!context) throw new Error('useApplications debe usarse dentro de ApplicationsProvider');
  return context;
}
