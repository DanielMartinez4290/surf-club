import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton } from '../../components/BackButton';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { EndTimeField, endTimeForSave } from '../../components/EndTimeField';
import { StartDateTimeField } from '../../components/StartDateTimeField';
import dayjs from 'dayjs';
import { parseEventTime } from '../../utils/eventTime';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { LocationPinPicker } from '../../components/LocationPinPicker';
import { CoHostField } from '../../components/CoHostField';
import { PaymentMethodsField } from '../../components/PaymentMethodsField';
import { type Coords, geocodePlace } from '../../location/geo';
import { apiDeleteEvent, apiGetEvent, apiUpdateEvent, apiUploadEventPhoto } from '../../api/events';
import { toApiError } from '../../api/client';
import { colors, radii, spacing, typography } from '../../theme';
import type { MemberSummary, PaymentMethod } from '../../types';

// This app is wake surfing only, so every outing gets this type.
const EVENT_TYPE = 'Wake Surfing';

export const EditEventScreen = ({ navigation, route }: { navigation: any; route: any }) => {
  const { eventId } = route.params;
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState<Coords | null>(null);
  const [pictureUrl, setPictureUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [numberOfSpots, setNumberOfSpots] = useState('');
  const [price, setPrice] = useState('0');
  // Spectators ride along without surfing; 0 spots means surfers only.
  const [spectatorSpots, setSpectatorSpots] = useState('0');
  const [spectatorPrice, setSpectatorPrice] = useState('0');
  // Ways members may pay; null takes every way the club has set up.
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[] | null>(null);
  const [ownerId, setOwnerId] = useState<number | undefined>();
  const [coHost, setCoHost] = useState<MemberSummary | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGetEvent(eventId).then((event) => {
      setTitle(event.title);
      setDescription(event.description);
      setLocation(event.location);
      setAddress(event.address ?? '');
      setPin(event.latitude != null && event.longitude != null ? { latitude: event.latitude, longitude: event.longitude } : null);
      setPictureUrl(event.picture_url);
      setStartTime(parseEventTime(event.start_time).toDate());
      setEndTime(event.end_time ? parseEventTime(event.end_time).toDate() : null);
      setNumberOfSpots(String(event.number_of_spots));
      setPrice(String(event.price));
      setSpectatorSpots(String(event.spectator_spots ?? 0));
      setSpectatorPrice(String(event.spectator_price ?? 0));
      setPaymentMethods(event.payment_methods?.length ? event.payment_methods : null);
      setOwnerId(event.user_id);
      setCoHost(event.co_host ?? null);
      setLoaded(true);
    });
  }, [eventId]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (result.canceled) return;

    setUploading(true);
    try {
      const { url } = await apiUploadEventPhoto(result.assets[0].uri);
      setPictureUrl(url);
    } catch (error) {
      Alert.alert('Upload failed', toApiError(error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    const endTimeValue = endTimeForSave(startTime, endTime);
    if (endTimeValue === 'before-start') {
      Alert.alert('Check the end time', 'The end time needs to be after the start time.');
      return;
    }
    setSaving(true);
    try {
      // No pin dropped? Look up the address (or the location name) so the outing still shows up on the map.
      const coords = pin ?? (await geocodePlace(address.trim() || location));
      await apiUpdateEvent(eventId, {
        title,
        description,
        event_type: EVENT_TYPE,
        location,
        address: address.trim() || null,
        latitude: coords?.latitude ?? null,
        longitude: coords?.longitude ?? null,
        picture_url: pictureUrl,
        start_time: dayjs(startTime).format('YYYY-MM-DD HH:mm:ss'),
        end_time: endTimeValue,
        number_of_spots: parseInt(numberOfSpots, 10),
        price: parseFloat(price) || 0,
        spectator_spots: parseInt(spectatorSpots, 10) || 0,
        spectator_price: parseFloat(spectatorPrice) || 0,
        payment_methods: paymentMethods,
        co_host_id: coHost?.id ?? null,
      });
      navigation.goBack();
    } catch (error) {
      Alert.alert('Could not save changes', toApiError(error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Cancel Outing', 'This removes the outing for everyone signed up. Continue?', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel Outing',
        style: 'destructive',
        onPress: async () => {
          await apiDeleteEvent(eventId);
          navigation.popToTop();
        },
      },
    ]);
  };

  if (!loaded) return null;

  return (
    <SafeAreaView style={styles.container}>
      <BackButton />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Edit Outing</Text>

          <TouchableOpacity style={styles.imagePicker} onPress={pickImage} disabled={uploading}>
            {pictureUrl ? (
              <Image source={{ uri: pictureUrl }} style={styles.image} contentFit="cover" />
            ) : (
              <Text style={styles.imagePickerText}>{uploading ? 'Uploading...' : 'Add a photo'}</Text>
            )}
          </TouchableOpacity>

          <TextField label="Title" value={title} onChangeText={setTitle} />
          <TextField
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            style={{ height: 100, textAlignVertical: 'top' }}
          />
          <TextField label="Location" value={location} onChangeText={setLocation} />
          <TextField
            label="Address (optional, only used for the map)"
            value={address}
            onChangeText={setAddress}
            autoCapitalize="words"
            textContentType="fullStreetAddress"
          />
          <LocationPinPicker place={address.trim() || location} value={pin} onChange={setPin} />

          <StartDateTimeField value={startTime} onChange={setStartTime} />
          <EndTimeField value={endTime} onChange={setEndTime} start={startTime} />

          <TextField
            label="Surfer Spots"
            keyboardType="number-pad"
            value={numberOfSpots}
            onChangeText={setNumberOfSpots}
          />
          <TextField
            label="Surfer Price ($, 0 for free)"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
          />
          <TextField
            label="Spectator Spots (0 for surfers only)"
            keyboardType="number-pad"
            value={spectatorSpots}
            onChangeText={setSpectatorSpots}
          />
          {(parseInt(spectatorSpots, 10) || 0) > 0 && (
            <TextField
              label="Spectator Price ($, 0 for free)"
              keyboardType="decimal-pad"
              value={spectatorPrice}
              onChangeText={setSpectatorPrice}
            />
          )}
          {/* Only matters when someone has something to pay. */}
          {((parseFloat(price) || 0) > 0 || ((parseInt(spectatorSpots, 10) || 0) > 0 && (parseFloat(spectatorPrice) || 0) > 0)) && (
            <PaymentMethodsField value={paymentMethods} onChange={setPaymentMethods} />
          )}
          <CoHostField value={coHost} onChange={setCoHost} ownerId={ownerId} />

          <Button title="Save Changes" onPress={handleSave} loading={saving} style={styles.spaced} />
          <Button title="Cancel Outing" variant="danger" onPress={handleDelete} style={styles.spaced} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  content: { padding: spacing.lg },
  heading: { ...typography.title, marginBottom: spacing.lg },
  imagePicker: {
    height: 160,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  imagePickerText: { color: colors.slate },
  spaced: { marginTop: spacing.sm },
});
