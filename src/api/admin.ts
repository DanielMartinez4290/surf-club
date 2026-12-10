import { api } from './client';
import type { AppSetting, PushFailure, SurfEvent, User } from '../types';

// Pushes that didn't reach someone, newest first (latest 100).
export const apiAdminListPushFailures = () => api.get<PushFailure[]>('/api/admin/push-failures').then((r) => r.data);

export const apiAdminClearPushFailures = () => api.delete('/api/admin/push-failures').then((r) => r.data);

export const apiAdminListUsers = () => api.get<User[]>('/api/admin/users').then((r) => r.data);

export const apiAdminGetUser = (userId: number) =>
  api.get<User>(`/api/admin/users/${userId}`).then((r) => r.data);

// A member's photos, managed by an admin: put a photo in a slot (replacing what's there),
// remove one (later photos shift up), or reorder (order[i] = current slot moving to slot i + 1).
export const apiAdminUploadUserImage = async (userId: number, uri: string, slot: number) => {
  const form = new FormData();
  form.append('image', { uri, name: `photo-${slot}.jpg`, type: 'image/jpeg' } as unknown as Blob);
  form.append('slot', String(slot));
  return api
    .post<User>(`/api/admin/users/${userId}/images`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then((r) => r.data);
};

export const apiAdminRemoveUserImage = (userId: number, slot: number) =>
  api.delete<User>(`/api/admin/users/${userId}/images/${slot}`).then((r) => r.data);

export const apiAdminReorderUserImages = (userId: number, order: number[]) =>
  api.put<User>(`/api/admin/users/${userId}/images/order`, { order }).then((r) => r.data);

// Admin correcting a member's details. phone_number: '' clears it; leaving a field out keeps it.
export const apiAdminUpdateUser = (
  userId: number,
  params: Partial<Pick<User, 'first_name' | 'last_name' | 'email' | 'phone_number' | 'bio' | 'birthday'>>
) => api.put<User>(`/api/admin/users/${userId}`, params).then((r) => r.data);

export const apiAdminDeleteUser = (userId: number) =>
  api.delete(`/api/admin/users/${userId}`).then((r) => r.data);

export const apiAdminListEvents = () => api.get<SurfEvent[]>('/api/admin/events').then((r) => r.data);

export const apiAdminDeleteEvent = (eventId: number) =>
  api.delete(`/api/admin/events/${eventId}`).then((r) => r.data);

// start_time is the outing's local clock time, formatted 'YYYY-MM-DD HH:mm:ss' like Edit Outing sends it.
export const apiAdminUpdateEventDate = (eventId: number, start_time: string) =>
  api.patch<SurfEvent>(`/api/admin/events/${eventId}/date`, { start_time }).then((r) => r.data);

/** Makes any member the outing's owner (they can then edit or cancel it). */
export const apiAdminChangeEventOwner = (eventId: number, userId: number) =>
  api.put<SurfEvent>(`/api/admin/events/${eventId}/owner`, { user_id: userId }).then((r) => r.data);

/**
 * Signs a member up for an outing ("going") on their behalf. notify: false skips the push to
 * them and to everyone else going, e.g. when quietly setting up an outing.
 */
export const apiAdminAddEventSignup = (eventId: number, userId: number, options: { notify?: boolean } = {}) =>
  api
    .post(`/api/admin/events/${eventId}/signups`, { user_id: userId, notify: options.notify ?? true })
    .then((r) => r.data);

export const apiAdminSendMassPush = (message: string) =>
  api.post('/api/admin/send-mass-push-notification', { message }).then((r) => r.data);

export const apiAdminGetSettings = () =>
  api.get<AppSetting[]>('/api/admin/settings').then((r) => r.data);

export const apiAdminUpdateSetting = (key: string, value: string) =>
  api.post('/api/admin/settings', { key, value }).then((r) => r.data);

export interface AdminLiveLocation {
  user: Pick<User, 'id' | 'first_name' | 'last_name' | 'images'>;
  event: Pick<SurfEvent, 'id' | 'title' | 'location' | 'latitude' | 'longitude'>;
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
  located_at: string | null;
  expires_at: string;
}

/** Everyone currently sharing "On my way", across all outings (admins only). */
export const apiAdminListLiveLocations = () =>
  api.get<AdminLiveLocation[]>('/api/admin/live-locations').then((r) => r.data);
