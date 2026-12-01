import { apiRequest } from './apiClient';

export type AlertFrequencyApi = 'instant' | 'daily' | 'weekly';
export interface JobAlertDto {
  id: string;
  query: string | null;
  location: string | null;
  modality: 'presencial' | 'hibrido' | 'remoto' | null;
  frequency: AlertFrequencyApi;
  active: boolean;
  createdAt: string;
}
export interface JobNotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}
export interface JobNotificationsResult { items: JobNotificationDto[]; unreadCount: number }
export interface CreateAlertInput { query?: string; location?: string; modality?: JobAlertDto['modality']; frequency: AlertFrequencyApi }

export const alertsApi = {
  list: () => apiRequest<JobAlertDto[]>('api/jobs/alerts'),
  create: (input: CreateAlertInput) => apiRequest<JobAlertDto>('api/jobs/alerts', { method: 'POST', body: input }),
  remove: (id: string) => apiRequest<void>(`api/jobs/alerts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  notifications: () => apiRequest<JobNotificationsResult>('api/jobs/notifications'),
  markRead: (id: string) => apiRequest<void>(`api/jobs/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest<void>('api/jobs/notifications/read-all', { method: 'PATCH' }),
};
