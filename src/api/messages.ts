import { api } from './client';
import type { DirectMessage, GroupMessage, SurfEvent, User } from '../types';

export interface MessageThread {
  user: Pick<User, 'id' | 'first_name' | 'last_name' | 'images'>;
  last_message: DirectMessage;
  unread_count: number;
}

export interface EventThread {
  event: Pick<SurfEvent, 'id' | 'title' | 'picture_url'>;
  last_message: GroupMessage | null;
}

export const apiGetMessageThreads = () =>
  api.get<MessageThread[]>('/api/messages/threads').then((r) => r.data);

export const apiGetEventThreads = () =>
  api.get<EventThread[]>('/api/group-messages/threads').then((r) => r.data);

export const apiGetConversation = (userIdTo: number) =>
  api
    .get<DirectMessage[]>('/api/messages/conversation', { params: { user_id_to: userIdTo } })
    .then((r) => r.data);

export const apiSendMessage = (userIdTo: number, message: string) =>
  api
    .post<DirectMessage>('/api/messages/send', { user_id_to: userIdTo, message })
    .then((r) => r.data);

export const apiMarkConversationRead = (userIdFrom: number) =>
  api.post('/api/messages/mark-read', { user_id_from: userIdFrom }).then((r) => r.data);

export const apiGetGroupConversation = (eventId: number) =>
  api
    .get<GroupMessage[]>('/api/group-messages/conversation', { params: { event_id: eventId } })
    .then((r) => r.data);

// Text, a photo or video (a URL from apiUploadGroupPhoto / apiUploadGroupVideo), or text with one.
export const apiSendGroupMessage = (
  eventId: number,
  message: string,
  media?: { imageUrl?: string; videoUrl?: string }
) =>
  api
    .post<GroupMessage>('/api/group-messages/send', {
      event_id: eventId,
      message: message || undefined,
      image_url: media?.imageUrl,
      video_url: media?.videoUrl,
    })
    .then((r) => r.data);

// Uploads a video at its original quality (the server keeps the first 30 seconds of a longer
// one). Large files can take a while on a phone connection, so this waits up to 10 minutes and
// reports progress (0-1).
export const apiUploadGroupVideo = async (
  eventId: number,
  video: { uri: string; mimeType?: string | null; fileName?: string | null },
  onProgress?: (fraction: number) => void
) => {
  const isMp4 = video.mimeType === 'video/mp4' || /\.mp4$/i.test(video.fileName ?? video.uri);
  const form = new FormData();
  form.append('event_id', String(eventId));
  form.append('video', {
    uri: video.uri,
    name: isMp4 ? 'chat-video.mp4' : 'chat-video.mov',
    type: isMp4 ? 'video/mp4' : 'video/quicktime',
  } as unknown as Blob);
  return api
    .post<{ url: string; duration: number | null; thumbnail_url: string | null }>('/api/group-messages/upload-video', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 10 * 60 * 1000,
      onUploadProgress: (e) => e.total && onProgress?.(e.loaded / e.total),
    })
    .then((r) => r.data);
};

export const apiUploadGroupPhoto = async (eventId: number, uri: string) => {
  const form = new FormData();
  form.append('event_id', String(eventId));
  form.append('image', { uri, name: 'chat-photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  return api
    .post<{ url: string }>('/api/group-messages/upload-photo', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
};
