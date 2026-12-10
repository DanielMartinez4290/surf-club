import dayjs from 'dayjs';
import { api } from './client';
import type { EventSignup, PaymentMethod, SignupRole, SurfEvent } from '../types';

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
  /** Second host's user id, or null for none. */
  co_host_id?: number | null;
  /** 0 spectator spots means surfers only. */
  spectator_spots?: number;
  spectator_price?: number;
  /** Ways members may pay; null accepts every way the club takes. */
  payment_methods?: PaymentMethod[] | null;
}

export const apiCreateEvent = (params: CreateEventParams) =>
  api.post<SurfEvent>('/api/events', params).then((r) => r.data);

export const apiUpdateEvent = (id: number, params: Partial<CreateEventParams>) =>
  api.put<SurfEvent>(`/api/events/${id}`, params).then((r) => r.data);

export const apiDeleteEvent = (id: number) => api.delete(`/api/events/${id}`).then((r) => r.data);

export const apiGetEventSignups = (eventId: number) =>
  api.get<EventSignup[]>(`/api/event-signup/${eventId}`).then((r) => r.data);

// Joining is always free; members of a paid outing pay afterwards (apiStartSignupPayment).
export const apiCreateSignup = (event_id: number, role: SignupRole = 'surfer') =>
  api.post<EventSignup>('/api/event-signup', { event_id, role }).then((r) => r.data);

// Cancels your own spot, or (as the outing's organizer or an admin) removes someone else.
// notify: false removes them without the "you're no longer on the list" push.
export const apiCancelSignup = (signupId: number, options: { notify?: boolean } = {}) =>
  api
    .delete(`/api/event-signup/${signupId}`, { params: options.notify === false ? { notify: 0 } : undefined })
    .then((r) => r.data);

// Starts paying for a spot you already have; the result feeds Stripe's payment sheet.
export const apiStartSignupPayment = (signupId: number) =>
  api
    .post<{ payment_intent_id: string; client_secret: string; publishable_key: string; amount: number }>(
      `/api/event-signup/${signupId}/payment-intent`
    )
    .then((r) => r.data);

// Tells the API a payment finished so the spot shows as paid right away. (Stripe also tells
// the API directly, so the spot still ends up paid if this call never happens.)
export const apiConfirmSignupPayment = (signupId: number, payment_intent_id: string) =>
  api
    .post<EventSignup>(`/api/event-signup/${signupId}/confirm-payment`, { payment_intent_id })
    .then((r) => r.data);

export interface PaymentOptions {
  card: boolean;
  venmo_username: string | null;
  /** The club's Zelle email or phone number. */
  zelle_recipient?: string | null;
}

// Which ways to pay the app should offer: card (Stripe, with Apple Pay), the club's Venmo and/or Zelle.
export const apiGetPaymentOptions = () => api.get<PaymentOptions>('/api/payment-options').then((r) => r.data);

// You've sent the outing's price on Venmo; the hosts are told to check and confirm it.
export const apiVenmoSent = (signupId: number) =>
  api.post<EventSignup>(`/api/event-signup/${signupId}/venmo-sent`).then((r) => r.data);

// You've sent the outing's price on Zelle; the hosts are told to check and confirm it.
export const apiZelleSent = (signupId: number) =>
  api.post<EventSignup>(`/api/event-signup/${signupId}/zelle-sent`).then((r) => r.data);

// A host or admin confirms a payment made outside the app (Venmo, Zelle, or cash as 'other').
export const apiMarkPaid = (signupId: number, via: 'venmo' | 'zelle' | 'other' = 'venmo') =>
  api.post<EventSignup>(`/api/event-signup/${signupId}/mark-paid`, { via }).then((r) => r.data);

// Undoes a mistaken confirmation (not for card payments, which are refunded in Stripe).
export const apiMarkUnpaid = (signupId: number) =>
  api.delete<EventSignup>(`/api/event-signup/${signupId}/mark-paid`).then((r) => r.data);
