import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftedChat, IMessage } from 'react-native-gifted-chat';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { apiGetGroupConversation, apiSendGroupMessage, apiUploadGroupPhoto } from '../../api/messages';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { promptBlock, promptReport } from '../../utils/moderation';
import { colors } from '../../theme';
import { renderChatMessage } from './chatMessage';
import type { GroupMessage } from '../../types';

/** Photos are shrunk to at most this wide before upload, to keep them quick to send and load. */
const MAX_PHOTO_WIDTH = 1600;

const toGiftedMessage = (m: GroupMessage): IMessage => ({
  _id: m.id,
  // A photo with no caption shows just the photo (older app builds get "📷 Photo" as text instead).
  text: m.image_url ? (m.caption ?? '') : m.message,
  image: m.image_url ?? undefined,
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
  const [messages, setMessages] = useState<IMessage[]>([]);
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
        const sent = await apiSendGroupMessage(eventId, '', url);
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

  const pickPhoto = useCallback(() => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    const fromCamera = async () => {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera access needed', 'Allow camera access in Settings to take a photo for the chat.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync(options);
      if (!result.canceled) sendPhoto(result.assets[0]);
    };
    const fromLibrary = async () => {
      const result = await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) sendPhoto(result.assets[0]);
    };
    Alert.alert('Send a photo', undefined, [
      { text: 'Take Photo', onPress: fromCamera },
      { text: 'Choose from Library', onPress: fromLibrary },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [sendPhoto]);

  // Long-press someone else's message to report it or block the sender.
  const onLongPressMessage = useCallback(
    (_context: unknown, message: IMessage) => {
      if (!user || message.user._id === user.id) return;
      const senderId = Number(message.user._id);
      const senderName = message.user.name || 'this member';
      Alert.alert('Message', message.text || (message.image ? 'Photo' : ''), [
        { text: 'Report Message', onPress: () => promptReport('group_message', Number(message._id), 'Message') },
        {
          text: `Block ${senderName}`,
          style: 'destructive',
          // Drop everything they've said from the thread right away.
          onPress: () =>
            promptBlock(senderId, senderName, () =>
              setMessages((prev) => prev.filter((m) => m.user._id !== senderId))
            ),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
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
              <TouchableOpacity onPress={pickPhoto} hitSlop={8} accessibilityRole="button" accessibilityLabel="Send a photo">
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
