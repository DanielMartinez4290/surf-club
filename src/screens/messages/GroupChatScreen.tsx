import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftedChat, IMessage } from 'react-native-gifted-chat';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { apiGetGroupConversation, apiSendGroupMessage, apiUploadGroupPhoto, apiUploadGroupVideo } from '../../api/messages';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { promptBlock, promptReport } from '../../utils/moderation';
import { colors } from '../../theme';
import { renderChatMessage } from './chatMessage';
import { renderVideoMessage, type VideoChatMessage } from './VideoMessage';
import { saveMediaToPhotos } from '../../utils/saveMedia';
import type { GroupMessage } from '../../types';

/** Photos are shrunk to at most this wide before upload, to keep them quick to send and load. */
const MAX_PHOTO_WIDTH = 1600;
/** Longest chat video. iOS's own trimmer enforces it (losslessly); the server is the backstop. */
const MAX_VIDEO_SECONDS = 30;

const toGiftedMessage = (m: GroupMessage): VideoChatMessage => ({
  _id: m.id,
  // A photo or video with no caption shows just the media (older app builds get "📷 Photo" or
  // "🎥 Video" as text instead).
  text: m.image_url || m.video_url ? (m.caption ?? '') : m.message,
  image: m.image_url ?? undefined,
  video: m.video_url ?? undefined,
  videoDuration: m.video_duration,
  videoThumbnail: m.video_thumbnail_url,
  createdAt: new Date(m.created_at),
  user: {
    _id: m.user_id_from,
    name: m.user_from?.first_name,
    avatar: m.user_from?.images.image_1 ?? undefined,
  },
});

export const GroupChatScreen = ({ route, navigation }: { route: any; navigation: any }) => {
  const { eventId } = route.params;
  const { user } = useAuth();
  const [messages, setMessages] = useState<VideoChatMessage[]>([]);
  const [sendingPhoto, setSendingPhoto] = useState(false);

  const load = useCallback(async () => {
    const conversation = await apiGetGroupConversation(eventId);
    setMessages(conversation.map(toGiftedMessage).reverse());
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const onSend = useCallback(
    async (newMessages: IMessage[] = []) => {
      const text = newMessages[0]?.text;
      if (!text) return;
      setMessages((prev) => GiftedChat.append(prev, newMessages));
      try {
        await apiSendGroupMessage(eventId, text);
      } catch (error) {
        // Not delivered (e.g. it tripped the language filter), so take it back out of the thread.
        setMessages((prev) => prev.filter((m) => m._id !== newMessages[0]._id));
        Alert.alert('Message not sent', toApiError(error).message);
      }
    },
    [eventId]
  );

  // Shrinks the photo, uploads it, then posts it. It shows in the thread right away and is taken
  // back out if sending fails.
  const sendPhoto = useCallback(
    async (asset: ImagePicker.ImagePickerAsset) => {
      if (!user) return;
      const tempId = `photo-${Date.now()}`;
      setMessages((prev) =>
        GiftedChat.append(prev, [
          { _id: tempId, text: '', image: asset.uri, createdAt: new Date(), user: { _id: user.id, name: user.first_name }, pending: true },
        ])
      );
      setSendingPhoto(true);
      try {
        const context = ImageManipulator.manipulate(asset.uri);
        if (asset.width > MAX_PHOTO_WIDTH) context.resize({ width: MAX_PHOTO_WIDTH });
        const rendered = await context.renderAsync();
        const photo = await rendered.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
        const { url } = await apiUploadGroupPhoto(eventId, photo.uri);
        const sent = await apiSendGroupMessage(eventId, '', { imageUrl: url });
        setMessages((prev) => prev.map((m) => (m._id === tempId ? toGiftedMessage(sent) : m)));
      } catch (error) {
        setMessages((prev) => prev.filter((m) => m._id !== tempId));
        Alert.alert('Photo not sent', toApiError(error).message);
      } finally {
        setSendingPhoto(false);
      }
    },
    [eventId, user]
  );

  // Uploads the video exactly as picked (no compression) and posts it, showing upload progress
  // in the thread. Taken back out if sending fails.
  const sendVideo = useCallback(
    async (asset: ImagePicker.ImagePickerAsset) => {
      if (!user) return;
      const tempId = `video-${Date.now()}`;
      const durationSeconds = asset.duration ? Math.min(asset.duration / 1000, MAX_VIDEO_SECONDS) : null;
      setMessages((prev) =>
        GiftedChat.append(prev, [
          {
            _id: tempId,
            text: '',
            video: asset.uri,
            videoDuration: durationSeconds,
            uploadProgress: 0,
            createdAt: new Date(),
            user: { _id: user.id, name: user.first_name },
            pending: true,
          },
        ])
      );
      setSendingPhoto(true);
      try {
        const { url } = await apiUploadGroupVideo(eventId, asset, (fraction) =>
          setMessages((prev) => prev.map((m) => (m._id === tempId ? { ...m, uploadProgress: fraction } : m)))
        );
        const sent = await apiSendGroupMessage(eventId, '', { videoUrl: url });
        setMessages((prev) => prev.map((m) => (m._id === tempId ? toGiftedMessage(sent) : m)));
      } catch (error) {
        setMessages((prev) => prev.filter((m) => m._id !== tempId));
        Alert.alert('Video not sent', toApiError(error).message);
      } finally {
        setSendingPhoto(false);
      }
    },
    [eventId, user]
  );

  const pickMedia = useCallback(() => {
    const photoOptions: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    // No compression: Passthrough keeps the original file, Current keeps its format (no HEVC to
    // H.264 conversion). allowsEditing opens iOS's trimmer for anything over 30 seconds, starting
    // on the first 30, and it cuts without re-encoding.
    const videoLibraryOptions: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['videos'],
      allowsEditing: true,
      videoMaxDuration: MAX_VIDEO_SECONDS,
      videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      quality: 1,
    };
    const videoCameraOptions: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['videos'],
      videoMaxDuration: MAX_VIDEO_SECONDS,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.High,
    };

    const fromCamera = async (video: boolean) => {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera access needed', 'Allow camera access in Settings to take photos and videos for the chat.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync(video ? videoCameraOptions : photoOptions);
      if (!result.canceled) (video ? sendVideo : sendPhoto)(result.assets[0]);
    };
    const fromLibrary = async (video: boolean) => {
      const result = await ImagePicker.launchImageLibraryAsync(video ? videoLibraryOptions : photoOptions);
      if (!result.canceled) (video ? sendVideo : sendPhoto)(result.assets[0]);
    };
    Alert.alert('Send a photo or video', `Videos can be up to ${MAX_VIDEO_SECONDS} seconds.`, [
      { text: 'Take Photo', onPress: () => fromCamera(false) },
      { text: 'Record Video', onPress: () => fromCamera(true) },
      { text: 'Choose Photo', onPress: () => fromLibrary(false) },
      { text: 'Choose Video', onPress: () => fromLibrary(true) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [sendPhoto, sendVideo]);

  // Long-press a message: anyone can save a photo or video to their phone; someone else's
  // message can also be reported, or its sender blocked.
  const onLongPressMessage = useCallback(
    (_context: unknown, message: IMessage) => {
      if (!user) return;
      const isMine = message.user._id === user.id;
      const media = message.pending ? null : message.video ? 'video' : message.image ? 'photo' : null;
      const mediaUrl = message.video ?? message.image;
      const senderId = Number(message.user._id);
      const senderName = message.user.name || 'this member';

      const actions: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [];
      if (media && mediaUrl) {
        actions.push({ text: media === 'video' ? 'Save Video' : 'Save Photo', onPress: () => saveMediaToPhotos(mediaUrl, media) });
      }
      if (!isMine) {
        actions.push({ text: 'Report Message', onPress: () => promptReport('group_message', Number(message._id), 'Message') });
        actions.push({
          text: `Block ${senderName}`,
          style: 'destructive',
          // Drop everything they've said from the thread right away.
          onPress: () =>
            promptBlock(senderId, senderName, () =>
              setMessages((prev) => prev.filter((m) => m.user._id !== senderId))
            ),
        });
      }
      if (actions.length === 0) return;
      actions.push({ text: 'Cancel', style: 'cancel' });
      Alert.alert(media === 'video' ? 'Video' : media === 'photo' ? 'Photo' : 'Message', message.text || undefined, actions);
    },
    [user]
  );

  if (!user) return null;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <GiftedChat
        messages={messages}
        onSend={onSend}
        renderMessage={renderChatMessage}
        renderMessageVideo={renderVideoMessage}
        onLongPressMessage={onLongPressMessage}
        onPressAvatar={(sender) =>
          navigation.navigate('UserProfile', {
            userId: Number(sender._id),
            firstName: sender.name ?? '',
            image: typeof sender.avatar === 'string' ? sender.avatar : null,
          })
        }
        user={{ _id: user.id, name: user.first_name }}
        textInputProps={{ placeholder: 'Message the group...' }}
        // Photo button to the left of the text box.
        renderActions={() => (
          <View style={styles.actions}>
            {sendingPhoto ? (
              <ActivityIndicator color={colors.ocean} />
            ) : (
              <TouchableOpacity onPress={pickMedia} hitSlop={8} accessibilityRole="button" accessibilityLabel="Send a photo or video">
                <Ionicons name="image-outline" size={26} color={colors.ocean} />
              </TouchableOpacity>
            )}
          </View>
        )}
        // Shrink the message list above the keyboard (instead of translating the whole
        // view up under the header) and measure the real on-screen position so the
        // nav header and bottom safe area are accounted for.
        keyboardAvoidingViewProps={{ behavior: 'padding', automaticOffset: true, keyboardVerticalOffset: 0 }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  actions: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
});
