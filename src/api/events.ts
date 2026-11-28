import dayjs from 'dayjs';
import { api } from './client';
import type { EventSignup, SurfEvent } from '../types';

export const apiUploadEventPhoto = async (uri: string) => {
  const form = new FormData();
  const filename = uri.split('/').pop() ?? 'event-photo.jpg';
  const match = /\.(\w+)$/.exec(filename);
  const type = match ? `image/${match[1]}` : 'image/jpeg';
  form.append('image', { uri, name: filename, type } as unknown as Blob);

  return api
    .post<{ url: string }>('/api/events/upload-photo', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
};

// Outing times are local clock times, so the server needs the phone's local date to know what "today" is.
export const apiGetEvents = () =>
  api.get<SurfEvent[]>('/api/events', { params: { today: dayjs().format('YYYY-MM-DD') } }).then((r) => r.data);

export const apiGetEvent = (id: number) =>
  api.get<SurfEvent>(`/api/events/${id}`).then((r) => r.data);

export interface CreateEventParams {
  title: string;
  description: string;
  event_type: string;
  location: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  picture_url: string | null;
  start_time: string;
  end_time: string | null;
  number_of_spots: number;
  price: number;
}

export const apiCreateEvent = (params: CreateEventParams) =>
  api.post<SurfEvent>('/api/events', params).then((r) => r.data);

export const apiUpdateEvent = (id: number, params: Partial<CreateEventParams>) =>
  api.put<SurfEvent>(`/api/events/${id}`, params).then((r) => r.data);

export const apiDeleteEvent = (id: number) => api.delete(`/api/events/${id}`).then((r) => r.data);

export const apiGetEventSignups = (eventId: number) =>
  api.get<EventSignup[]>(`/api/event-signup/${eventId}`).then((r) => r.data);

export const apiCreateSignup = (event_id: number, payment_intent_id?: string) =>
  api.post<EventSignup>('/api/event-signup', { event_id, payment_intent_id }).then((r) => r.data);

// Cancels your own spot, or (as the outing's organizer or an admin) removes someone else.
// notify: false removes them without the "you're no longer on the list" push.
export const apiCancelSignup = (signupId: number, options: { notify?: boolean } = {}) =>
  api
    .delete(`/api/event-signup/${signupId}`, { params: options.notify === false ? { notify: 0 } : undefined })
    .then((r) => r.data);

export const apiCreatePaymentIntent = (event_id: number) =>
  api
    .post<{ client_secret: string; publishable_key: string; amount: number }>(
      '/api/stripe/create-payment-intent',
      { event_id }
    )
    .then((r) => r.data);
