import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { formatEventDate, formatEventTimeRange } from '../../utils/eventTime';
// Stripe is temporarily disabled — see handleJoin below. Re-import when re-enabling:
// import { useStripe } from '@stripe/stripe-react-native';
import { Button } from '../../components/Button';
import {
  apiCancelSignup,
  // apiCreatePaymentIntent, // unused while Stripe is disabled
  apiCreateSignup,
  apiGetEvent,
  apiGetEventSignups,
} from '../../api/events';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { promptReport } from '../../utils/moderation';
import { getActiveShare, shareWindow, stopLiveShare } from '../../location/liveShare';
import { colors, layout, radii, spacing, typography } from '../../theme';
import type { EventSignup, SurfEvent } from '../../types';

/** Share of the outing photo's height trimmed off the top, and again off the bottom. */
const IMAGE_TRIM = 0.1;
/** How far the host/details row and the Going roster sit in from the page's left edge. */
const INDENT = 12;
const ROSTER_AVATAR = 88;
/** Extra space between the host photo and the outing details. */
const DETAILS_EXTRA_INDENT = 20;

export const EventSignupScreen = ({ navigation, route }: { navigation: any; route: any }) => {
  const { eventId } = route.params;
  const { user } = useAuth();
  // Signed out = guest browsing: outing details only. Who's going, joining, chat and reporting need an account.
  const isGuest = !user;
  // const { initPaymentSheet, presentPaymentSheet } = useStripe(); // Stripe disabled — see handleJoin

  const [event, setEvent] = useState<SurfEvent | null>(null);
  const [signups, setSignups] = useState<EventSignup[]>([]);
  const [joining, setJoining] = useState(false);
  // Organizer (or admin) editing who's going: shows a remove button on each member.
  const [managing, setManaging] = useState(false);
  // Matches the box to the photo's own proportions once it loads, so "cover"
  // has nothing to crop — organizers upload photos of all shapes, and a
  // fixed height was cropping into them unpredictably.
  const [imageAspectRatio, setImageAspectRatio] = useState(16 / 9);
  // Width of the host/details row (same as the Going grid), so the details can line up with its second column.
  const [summaryWidth, setSummaryWidth] = useState(0);

  const load = useCallback(async () => {
    const [eventData, signupData] = await Promise.all([
      apiGetEvent(eventId),
      isGuest ? Promise.resolve([]) : apiGetEventSignups(eventId),
    ]);
    setEvent(eventData);
    setSignups(signupData);
  }, [eventId, isGuest]);

  useEffect(() => {
    load();
  }, [load]);

  // Whether this phone is currently sharing "on my way" for this outing (refreshes when coming back from the map).
  const [sharingHere, setSharingHere] = useState(false);
  useEffect(() => {
    const check = () => getActiveShare().then((share) => setSharingHere(share?.eventId === eventId));
    check();
    return navigation.addListener('focus', check);
  }, [navigation, eventId]);

  const mySignup = signups.find((s) => s.user_id === user?.id);
  const isOrganizer = event?.user_id === user?.id;

  const handleJoin = async () => {
    if (!event) return;
    setJoining(true);
    try {
      // Stripe checkout is temporarily disabled — everyone is just marked
      // interested/confirmed without being charged. Re-enable by restoring
      // this block (and the payment_intent_id it passes to apiCreateSignup)
      // once Stripe is wired up in production.
      //
      // let paymentIntentId: string | undefined;
      //
      // if (event.price > 0) {
      //   const { client_secret } = await apiCreatePaymentIntent(event.id);
      //   paymentIntentId = client_secret.split('_secret_')[0];
      //
      //   const { error: initError } = await initPaymentSheet({
      //     paymentIntentClientSecret: client_secret,
      //     merchantDisplayName: 'Wakesurf Club',
      //   });
      //   if (initError) throw new Error(initError.message);
      //
      //   const { error: presentError } = await presentPaymentSheet();
      //   if (presentError) {
      //     if (presentError.code !== 'Canceled') {
      //       Alert.alert('Payment failed', presentError.message);
      //     }
      //     return;
      //   }
      // }
      //
      // await apiCreateSignup(event.id, paymentIntentId);

      await apiCreateSignup(event.id);
      await load();
    } catch (error) {
      Alert.alert('Could not join', toApiError(error).message);
    } finally {
      setJoining(false);
    }
  };

  const confirmRemove = (signup: EventSignup) => {
    const name = signup.user?.first_name ?? 'this member';
    const remove = async (notify: boolean) => {
      try {
        await apiCancelSignup(signup.id, { notify });
        await load();
      } catch (error) {
        Alert.alert('Could not remove', toApiError(error).message);
      }
    };
    // Notifying is the choice for a real outing; removing quietly suits clearing out an outing
    // being reused, where people never meant to go.
    Alert.alert(`Remove ${name}?`, `Do you want to let ${name} know they're no longer on the list for this outing?`, [
      { text: 'Remove and Notify', style: 'destructive', onPress: () => remove(true) },
      { text: "Remove Without Notifying", style: 'destructive', onPress: () => remove(false) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleLeave = async () => {
    if (!mySignup) return;
    try {
      await apiCancelSignup(mySignup.id);
      // No longer going, so stop sharing "on my way" for this outing.
      if (sharingHere) await stopLiveShare();
      await load();
    } catch (error) {
      Alert.alert('Could not cancel', toApiError(error).message);
    }
  };

  // Show the outing's title in the header, next to the back button. With no photo to put the
  // edit button on, the organizer's pencil goes on the right of the header instead.
  useLayoutEffect(() => {
    navigation.setOptions({
      title: event?.title ?? '',
      headerRight:
        event && isOrganizer && !event.picture_url
          ? () => (
              <TouchableOpacity
                onPress={() => navigation.navigate('EditEvent', { eventId: event.id })}
                accessibilityRole="button"
                accessibilityLabel="Edit outing"
                hitSlop={8}
              >
                <Ionicons name="pencil" size={22} color={colors.ocean} />
              </TouchableOpacity>
            )
          : undefined,
    });
  }, [navigation, event, isOrganizer]);

  if (!event) return null;

  // Guests don't load the roster, so they go by the count the outing itself reports.
  const spotsTaken = isGuest ? event.spots_taken : signups.length;
  const isFull = spotsTaken >= event.number_of_spots;
  // Going lists guests only. The boat owner is already shown as the host above, so leaving them
  // out (even if they also tapped I'm Going) makes it clear who's coming along.
  const roster = signups.filter((s) => s.user_id !== event.user_id);
  // The organizer (or an admin) can take anyone off the list.
  const canManage = !isGuest && (isOrganizer || !!user?.is_admin);
  const removable = (s: EventSignup) => s.user_id !== event.user_id;
  const isManaging = managing && canManage && roster.some(removable);
  const editOuting = () => navigation.navigate('EditEvent', { eventId: event.id });

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {event.picture_url && (
          <View>
            <Image
              source={{ uri: event.picture_url }}
              // Trim 10% off the top and bottom (cover crops evenly) to leave more room for the details.
              style={[styles.image, { aspectRatio: imageAspectRatio / (1 - 2 * IMAGE_TRIM) }]}
              contentFit="cover"
              onLoad={(e) => {
                const { width, height } = e.source;
                if (width && height) setImageAspectRatio(width / height);
              }}
            />
            {isOrganizer && <EditButton onPress={editOuting} style={styles.editOnImage} />}
          </View>
        )}
        <View style={styles.content}>

          {/* Host on the left, outing details on the right, to keep the page short. */}
          <View style={styles.summaryRow} onLayout={(e) => setSummaryWidth(e.nativeEvent.layout.width)}>
            {event.organizer && (
              <TouchableOpacity
                style={styles.organizer}
                disabled={isGuest}
                onPress={() =>
                  navigation.navigate('UserProfile', {
                    userId: event.organizer!.id,
                    firstName: event.organizer!.first_name,
                    image: event.organizer!.images.image_1,
                  })
                }
              >
                {event.organizer.images.image_1 ? (
                  <Image source={{ uri: event.organizer.images.image_1 }} style={styles.organizerAvatar} />
                ) : (
                  <View style={styles.organizerAvatar} />
                )}
                <Text style={styles.organizerText}>Hosted by</Text>
                <Text style={styles.organizerName} numberOfLines={1}>
                  {event.organizer.first_name}
                </Text>
              </TouchableOpacity>
            )}

            {/* Start the details a little right of where the second Going photo starts, for breathing room from the host photo. */}
            <View
              style={[
                styles.details,
                summaryWidth > 0 && {
                  paddingLeft: Math.max(0, (summaryWidth / 3 - ROSTER_AVATAR) / 2) + DETAILS_EXTRA_INDENT,
                },
              ]}
            >
              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={16} color={colors.ocean} />
                <Text style={styles.metaText}>{formatEventDate(event.start_time)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="time-outline" size={16} color={colors.ocean} />
                <Text style={styles.metaText}>{formatEventTimeRange(event.start_time, event.end_time)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={16} color={colors.ocean} />
                <Text style={styles.metaText}>{event.location}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="people-outline" size={16} color={colors.ocean} />
                <Text style={styles.metaText}>
                  {spotsTaken}/{event.number_of_spots} spots taken
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="cash-outline" size={16} color={colors.ocean} />
                <Text style={styles.metaText}>{event.price > 0 ? `$${event.price} per person` : 'Free'}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.description}>{event.description}</Text>

          {isGuest && (
            <>
              <Button
                title={isFull ? 'Outing Full' : 'Sign in to join'}
                onPress={() => navigation.navigate('Welcome')}
                disabled={isFull}
                style={styles.spaced}
              />
              {!isFull && <Text style={styles.notCharged}>A free account lets the host know you're coming.</Text>}
            </>
          )}

          {!isGuest && !isOrganizer && !mySignup && (
            <>
              <Button
                title={isFull ? 'Outing Full' : "I'm Going"}
                onPress={handleJoin}
                loading={joining}
                disabled={isFull}
                style={styles.spaced}
              />
              {!isFull && <Text style={styles.notCharged}>You will not be charged at this time.</Text>}
            </>
          )}

          <View style={styles.rosterHeader}>
            <Text style={styles.rosterHeading}>Going</Text>
            {canManage && roster.some(removable) && (
              <TouchableOpacity onPress={() => setManaging((m) => !m)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.manageLink}>{isManaging ? 'Done' : 'Manage'}</Text>
              </TouchableOpacity>
            )}
          </View>
          {isGuest ? (
            <Text style={[styles.emptyRoster, styles.indented]}>Sign in to see who's going.</Text>
          ) : (
            <FlatList
              style={styles.indented}
              data={roster}
              keyExtractor={(item) => String(item.id)}
              scrollEnabled={false}
              numColumns={3}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.rosterRow}
                  disabled={!item.user}
                  accessibilityLabel={isManaging && removable(item) ? `Remove ${item.user?.first_name}` : undefined}
                  onPress={() => {
                    if (isManaging && removable(item)) {
                      confirmRemove(item);
                    } else if (item.user) {
                      navigation.navigate('UserProfile', {
                        userId: item.user.id,
                        firstName: item.user.first_name,
                        image: item.user.images.image_1,
                      });
                    }
                  }}
                >
                  <View>
                    {item.user?.images.image_1 ? (
                      <Image source={{ uri: item.user.images.image_1 }} style={styles.rosterAvatar} />
                    ) : (
                      <View style={[styles.rosterAvatar, styles.rosterAvatarPlaceholder]} />
                    )}
                    {isManaging && removable(item) && (
                      <View style={styles.removeBadge}>
                        <Ionicons name="close" size={16} color={colors.white} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.rosterName}>{item.user?.first_name}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.emptyRoster}>No one is going yet.</Text>}
            />
          )}

          {(mySignup || isOrganizer) && (sharingHere || shareWindow(event).isOpen) && (
            <TouchableOpacity
              style={styles.liveCard}
              onPress={() => navigation.navigate('LiveMap', { event })}
              accessibilityRole="button"
            >
              <View style={[styles.liveIcon, sharingHere && styles.liveIconOn]}>
                <Ionicons name="navigate" size={20} color={sharingHere ? colors.white : colors.ocean} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.liveTitle}>{sharingHere ? "You're sharing your location" : 'Live map'}</Text>
                <Text style={styles.liveSubtitle}>
                  {sharingHere ? 'Tap to see who else is on the way or stop sharing.' : 'See who is on the way, and share where you are.'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.slate} />
            </TouchableOpacity>
          )}

          {(mySignup || isOrganizer) && (
            <Button
              title="Group Chat"
              variant="secondary"
              onPress={() => navigation.navigate('GroupChat', { eventId: event.id, title: event.title, image: event.picture_url })}
              style={styles.spaced}
            />
          )}

          {mySignup && !isOrganizer && (
            <Button title="Cancel My Spot" variant="danger" onPress={handleLeave} style={styles.spaced} />
          )}

          {!isGuest && !isOrganizer && (
            <TouchableOpacity
              style={styles.reportLink}
              onPress={() => promptReport('event', event.id, 'Outing')}
              accessibilityRole="button"
            >
              <Ionicons name="flag-outline" size={16} color={colors.slate} />
              <Text style={styles.reportLinkText}>Report this outing</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

/** Round pencil button for the organizer to edit the outing. */
const EditButton = ({ onPress, style }: { onPress: () => void; style?: object }) => (
  <TouchableOpacity
    style={[styles.editButton, style]}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel="Edit outing"
    hitSlop={8}
  >
    <Ionicons name="pencil" size={18} color={colors.white} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  scroll: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  image: { width: '100%', backgroundColor: colors.border },
  content: { padding: spacing.lg, paddingTop: spacing.md },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editOnImage: { position: 'absolute', top: spacing.md, right: spacing.md },
  // Host, details, and the Going roster sit a little in from the page edge.
  indented: { marginLeft: INDENT },
  // Laid out on the same three columns as the Going grid: host centered over the first photo, details from the second.
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', marginLeft: INDENT },
  organizer: { alignItems: 'center', width: '33.33%' },
  organizerAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.border },
  organizerText: { ...typography.caption, marginTop: spacing.xs },
  organizerName: { ...typography.body, fontWeight: '700' },
  // Line the details up with the host photo (same height), not the photo plus the name under it.
  details: { flex: 1, gap: spacing.xs, minHeight: 100, justifyContent: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { ...typography.body, color: colors.slate, flex: 1 },
  description: { ...typography.body, marginTop: spacing.md, marginLeft: INDENT },
  spaced: { marginTop: spacing.md },
  notCharged: { ...typography.caption, textAlign: 'center', marginTop: spacing.xs },
  rosterHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    marginLeft: INDENT,
    marginRight: INDENT,
  },
  rosterHeading: { ...typography.heading },
  manageLink: { color: colors.ocean, fontSize: 15, fontWeight: '700' },
  removeBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rosterRow: { width: '33.33%', alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  rosterAvatar: { width: ROSTER_AVATAR, height: ROSTER_AVATAR, borderRadius: ROSTER_AVATAR / 2, backgroundColor: colors.border },
  rosterAvatarPlaceholder: {},
  rosterName: { ...typography.body, textAlign: 'center' },
  emptyRoster: { ...typography.caption },
  liveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  liveIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.lakeTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveIconOn: { backgroundColor: colors.ocean },
  liveTitle: { ...typography.body, fontWeight: '700' },
  liveSubtitle: { ...typography.caption, marginTop: 2 },
  reportLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  reportLinkText: { ...typography.caption, fontWeight: '600' },
});
