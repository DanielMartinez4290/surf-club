import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import DateTimePicker from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import * as ImagePicker from 'expo-image-picker';
import { SortablePhotoGrid } from '../../components/SortablePhotoGrid';
import {
  apiAdminGetUser,
  apiAdminRemoveUserImage,
  apiAdminReorderUserImages,
  apiAdminUpdateUser,
  apiAdminUploadUserImage,
} from '../../api/admin';
import { toApiError } from '../../api/client';
import { phoneDigits } from '../../utils/phone';
import { colors, radii, spacing, typography } from '../../theme';
import type { RootStackParamList } from '../../navigation/types';
import type { UserImages } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminEditUser'>;

// Admins correcting a member's details. Email and phone are saved as entered (no verification
// step): the admin is vouching for them.
export const AdminEditUserScreen = ({ navigation, route }: Props) => {
  const { userId } = route.params;
  const [loaded, setLoaded] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [showBirthdayPicker, setShowBirthdayPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastLogin, setLastLogin] = useState<string | null>(null);
  const [images, setImages] = useState<UserImages | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [draggingPhoto, setDraggingPhoto] = useState(false);

  useEffect(() => {
    apiAdminGetUser(userId)
      .then((member) => {
        setFirstName(member.first_name);
        setLastName(member.last_name);
        setEmail(member.email);
        setPhone(member.phone_number ?? '');
        setBio(member.bio ?? '');
        setBirthday(member.birthday ? dayjs(member.birthday).toDate() : null);
        setLastLogin(member.last_login_at ?? null);
        setImages(member.images);
        setLoaded(true);
      })
      .catch((error) => {
        Alert.alert('Could not load member', toApiError(error).message);
        navigation.goBack();
      });
  }, [userId, navigation]);

  // Photos save straight away (like the member's own Edit Profile), separate from Save below.
  const choosePhoto = async (slot: number) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;
    setUploadingSlot(slot);
    try {
      setImages((await apiAdminUploadUserImage(userId, result.assets[0].uri, slot)).images);
    } catch (error) {
      Alert.alert('Upload failed', toApiError(error).message);
    } finally {
      setUploadingSlot(null);
    }
  };

  const removePhoto = (slot: number) => {
    Alert.alert('Remove this photo?', `It's deleted from ${firstName || 'their'}'s profile for good.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setUploadingSlot(slot);
          try {
            setImages((await apiAdminRemoveUserImage(userId, slot)).images);
          } catch (error) {
            Alert.alert('Could not remove photo', toApiError(error).message);
          } finally {
            setUploadingSlot(null);
          }
        },
      },
    ]);
  };

  // An empty slot adds a photo; a filled one offers to replace or remove it.
  const handlePhotoSlot = (slot: number) => {
    if (!images?.[`image_${slot}` as keyof UserImages]) {
      choosePhoto(slot);
      return;
    }
    Alert.alert('Photo', undefined, [
      { text: 'Replace Photo', onPress: () => choosePhoto(slot) },
      { text: 'Remove Photo', style: 'destructive', onPress: () => removePhoto(slot) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Show the new order right away so the grid doesn't snap back, then save it.
  const handleReorder = async (order: number[]) => {
    if (!images) return;
    const previous = images;
    setImages(
      Object.fromEntries(
        order.map((fromSlot, i) => [`image_${i + 1}`, previous[`image_${fromSlot}` as keyof UserImages]])
      ) as unknown as UserImages
    );
    try {
      setImages((await apiAdminReorderUserImages(userId, order)).images);
    } catch (error) {
      setImages(previous);
      Alert.alert('Could not reorder photos', toApiError(error).message);
    }
  };

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      Alert.alert('Missing info', 'First name, last name and email are required.');
      return;
    }
    const digits = phoneDigits(phone);
    if (digits && digits.length !== 10) {
      Alert.alert('Check the phone number', 'Use a 10-digit US number, or leave it blank to remove it.');
      return;
    }
    setSaving(true);
    try {
      await apiAdminUpdateUser(userId, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone_number: digits,
        bio: bio.trim() || null,
        birthday: birthday ? dayjs(birthday).format('YYYY-MM-DD') : null,
      });
      navigation.goBack();
    } catch (error) {
      Alert.alert('Could not save', toApiError(error).message);
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <BackButton />
      {!loaded ? (
        <ActivityIndicator style={styles.loading} color={colors.ocean} />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={!draggingPhoto}>
            <Text style={styles.heading}>Edit {firstName || 'member'}'s profile</Text>
            <Text style={styles.subtext}>Admin only. Changes save to their account right away.</Text>
            <Text style={styles.subtext}>
              Last opened the app: {lastLogin ? dayjs(lastLogin).format('ddd, MMM D, YYYY · h:mm A') : 'Not yet recorded'}
            </Text>

            {images && (
              <>
                <SortablePhotoGrid
                  images={images}
                  uploadingSlot={uploadingSlot}
                  onPickImage={handlePhotoSlot}
                  onReorder={handleReorder}
                  onDragActiveChange={setDraggingPhoto}
                />
                <Text style={styles.photoHint}>
                  Tap to add, replace or remove a photo. Hold and drag to reorder. Photo changes save right away.
                </Text>
              </>
            )}

            <TextField label="First Name" value={firstName} onChangeText={setFirstName} />
            <TextField label="Last Name" value={lastName} onChangeText={setLastName} />
            <TextField
              label="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextField
              label="Phone Number (blank for none)"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              maxLength={14}
            />
            <TouchableOpacity style={styles.dateButton} onPress={() => setShowBirthdayPicker(true)}>
              <Text style={styles.dateLabel}>Birthday</Text>
              <Text style={[styles.dateValue, !birthday && styles.datePlaceholder]}>
                {birthday ? dayjs(birthday).format('MMM D, YYYY') : 'Not set'}
              </Text>
            </TouchableOpacity>
            {showBirthdayPicker && (
              <DateTimePicker
                value={birthday ?? dayjs().subtract(25, 'year').toDate()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                maximumDate={new Date()}
                onChange={(_, date) => {
                  setShowBirthdayPicker(Platform.OS === 'ios');
                  if (date) setBirthday(date);
                }}
              />
            )}
            <TextField
              label="About Me"
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={4}
              style={{ height: 100, textAlignVertical: 'top' }}
            />

            <Button title="Save Changes" onPress={handleSave} loading={saving} style={styles.spaced} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  loading: { marginTop: spacing.xl },
  content: { padding: spacing.lg, paddingTop: spacing.md },
  heading: { ...typography.title },
  subtext: { ...typography.body, color: colors.slate, marginBottom: spacing.lg },
  photoHint: { ...typography.caption, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.lg },
  dateButton: {
    height: 50,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  dateLabel: { ...typography.caption },
  dateValue: { ...typography.body, marginTop: 2 },
  datePlaceholder: { color: colors.slate },
  spaced: { marginTop: spacing.sm },
});
