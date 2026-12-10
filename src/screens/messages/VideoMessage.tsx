import React, { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { IMessage } from 'react-native-gifted-chat';
import { colors, radii, spacing } from '../../theme';
import { saveMediaToPhotos } from '../../utils/saveMedia';

/** A chat message's video, plus upload progress while it's still sending. */
export type VideoChatMessage = IMessage & { videoDuration?: number | null; uploadProgress?: number };

const formatDuration = (seconds?: number | null) =>
  seconds == null ? '' : `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

// Full-screen player. Only mounted while open, so the thread doesn't download every video.
const VideoPlayerModal = ({ uri, onClose }: { uri: string; onClose: () => void }) => {
  const player = useVideoPlayer(uri, (p) => p.play());
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    await saveMediaToPhotos(uri, 'video');
    setSaving(false);
  };
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.playerBackdrop}>
        <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls contentFit="contain" />
        <SafeAreaView style={styles.closeArea} edges={['top']} pointerEvents="box-none">
          <View style={styles.topButtons}>
            <TouchableOpacity onPress={save} disabled={saving} style={styles.closeButton} accessibilityRole="button" accessibilityLabel="Save video to Photos" hitSlop={8}>
              {saving ? <ActivityIndicator color={colors.white} /> : <Ionicons name="download-outline" size={24} color={colors.white} />}
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={styles.closeButton} accessibilityRole="button" accessibilityLabel="Close video" hitSlop={8}>
              <Ionicons name="close" size={26} color={colors.white} />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

/** Passed as GiftedChat's renderMessageVideo: a tile with a play button that opens the player. */
// The tile is its own button, so it passes long-presses on to the chat's message menu itself.
export const renderVideoMessage = ({
  currentMessage,
  onLongPressMessage,
}: {
  currentMessage: VideoChatMessage;
  onLongPressMessage?: (context?: unknown, message?: unknown) => void;
}) => <VideoTile message={currentMessage} onLongPress={() => onLongPressMessage?.(undefined, currentMessage)} />;

const VideoTile = ({ message, onLongPress }: { message: VideoChatMessage; onLongPress: () => void }) => {
  const [open, setOpen] = useState(false);
  const uploading = message.pending && message.uploadProgress !== undefined;

  return (
    <>
      <TouchableOpacity
        style={styles.tile}
        onPress={() => message.video && !message.pending && setOpen(true)}
        onLongPress={onLongPress}
        disabled={message.pending}
        accessibilityRole="button"
        accessibilityLabel="Play video"
      >
        <View style={styles.playCircle}>
          <Ionicons name={message.pending ? 'cloud-upload-outline' : 'play'} size={30} color={colors.white} />
        </View>
        <Text style={styles.caption}>
          {uploading
            ? `Uploading ${Math.round((message.uploadProgress ?? 0) * 100)}%`
            : `Video${message.videoDuration ? ` · ${formatDuration(message.videoDuration)}` : ''}`}
        </Text>
      </TouchableOpacity>
      {open && message.video && <VideoPlayerModal uri={message.video} onClose={() => setOpen(false)} />}
    </>
  );
};

const styles = StyleSheet.create({
  tile: {
    width: 220,
    height: 150,
    margin: 3,
    borderRadius: radii.md,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  playCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { color: colors.white, fontSize: 13, fontWeight: '600' },
  playerBackdrop: { flex: 1, backgroundColor: '#000' },
  closeArea: { position: 'absolute', top: 0, right: 0 },
  topButtons: { flexDirection: 'row' },
  closeButton: {
    margin: spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
