import React, { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { IMessage } from 'react-native-gifted-chat';
import { colors, radii, spacing } from '../../theme';
import { saveMediaToPhotos } from '../../utils/saveMedia';

/** A chat message's video, plus upload progress while it's still sending. */
export type VideoChatMessage = IMessage & {
  videoDuration?: number | null;
  /** A still from the video, shown on the tile before it's played. */
  videoThumbnail?: string | null;
  uploadProgress?: number;
};

const formatDuration = (seconds?: number | null) =>
  seconds == null ? '' : `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

// Full-screen player. Only mounted while open, so the thread doesn't download every video.
// Close and Save sit in their own bar above the video rather than on top of it, so the native
// controls and the status bar can never cover them. Android's back button closes it too.
const VideoPlayerModal = ({ uri, onClose }: { uri: string; onClose: () => void }) => {
  const player = useVideoPlayer(uri, (p) => p.play());
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    await saveMediaToPhotos(uri, 'video');
    setSaving(false);
  };
  const close = () => {
    player.pause();
    onClose();
  };
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
      supportedOrientations={['portrait', 'landscape']}
      statusBarTranslucent
    >
      {/* A Modal is its own native window, so it measures its own safe area. */}
      <SafeAreaProvider>
        <SafeAreaView style={styles.playerBackdrop} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.topBar}>
            <TouchableOpacity
              onPress={close}
              style={styles.doneButton}
              accessibilityRole="button"
              accessibilityLabel="Close video"
              hitSlop={12}
            >
              <Ionicons name="close" size={24} color={colors.white} />
              <Text style={styles.doneText}>Done</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={save}
              disabled={saving}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Save video to Photos"
              hitSlop={12}
            >
              {saving ? <ActivityIndicator color={colors.white} /> : <Ionicons name="download-outline" size={24} color={colors.white} />}
            </TouchableOpacity>
          </View>
          <VideoView
            player={player}
            style={styles.video}
            nativeControls
            contentFit="contain"
            // This player is already full screen; the native fullscreen view has no way back here.
            fullscreenOptions={{ enable: false }}
            allowsPictureInPicture={false}
          />
        </SafeAreaView>
      </SafeAreaProvider>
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
        {message.videoThumbnail && (
          <Image source={{ uri: message.videoThumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        )}
        <View style={styles.playCircle}>
          <Ionicons name={message.pending ? 'cloud-upload-outline' : 'play'} size={30} color={colors.white} />
        </View>
        <Text style={[styles.caption, message.videoThumbnail ? styles.captionOnImage : null]}>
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
    overflow: 'hidden',
  },
  playCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { color: colors.white, fontSize: 13, fontWeight: '600' },
  // Keeps the caption readable over a bright preview.
  captionOnImage: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(0,0,0,0.55)',
    overflow: 'hidden',
  },
  playerBackdrop: { flex: 1, backgroundColor: '#000' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  video: { flex: 1 },
  doneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  doneText: { color: colors.white, fontSize: 16, fontWeight: '600' },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
