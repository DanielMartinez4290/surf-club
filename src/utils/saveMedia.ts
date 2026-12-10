import { Alert, Linking } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Downloads a group chat photo or video at full quality and saves it to the phone's photo
 * library. Asks for add-only access (it never reads the library). Returns whether it saved.
 */
export const saveMediaToPhotos = async (url: string, kind: 'photo' | 'video'): Promise<boolean> => {
  // Loaded on first use: builds made before this native module was added can't load it, and
  // importing it up front would crash them as soon as the chat opens.
  let MediaLibrary: typeof import('expo-media-library');
  try {
    MediaLibrary = await import('expo-media-library');
  } catch {
    Alert.alert('Update needed', 'Saving photos and videos needs the latest version of Wakesurf Club.');
    return false;
  }

  const permission = await MediaLibrary.requestPermissionsAsync(true, [kind]);
  if (!permission.granted) {
    Alert.alert(
      'Photos access needed',
      `Allow Wakesurf Club to add to your photo library in Settings to save this ${kind}.`,
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]
    );
    return false;
  }

  const extension = (url.split('?')[0].match(/\.(\w+)$/)?.[1] ?? (kind === 'video' ? 'mp4' : 'jpg')).toLowerCase();
  const folder = new Directory(Paths.cache, 'saved-media');
  if (!folder.exists) folder.create();
  const target = new File(folder, `wakesurf-${Date.now()}.${extension}`);

  try {
    const file = await File.downloadFileAsync(url, target);
    await MediaLibrary.Asset.create(file.uri);
    Alert.alert('Saved', `The ${kind} is in your Photos.`);
    return true;
  } catch (error) {
    Alert.alert('Could not save', `The ${kind} couldn't be saved. Check your connection and try again.`);
    return false;
  } finally {
    // The library keeps its own copy; drop the downloaded one.
    try {
      if (target.exists) target.delete();
    } catch {
      // Cache files are cleared by the system eventually anyway.
    }
  }
};
