import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, AppState, FlatList, Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { formatEventDate, formatEventTimeRange } from '../../utils/eventTime';
import { initStripe, useStripe } from '@stripe/stripe-react-native';
import * as Clipboard from 'expo-clipboard';
import { Button } from '../../components/Button';
import {
  apiCancelSignup,
  apiConfirmSignupPayment,
  apiCreateSignup,
  apiGetEvent,
  apiGetEventSignups,
  apiGetPaymentOptions,
  apiMarkPaid,
  apiMarkUnpaid,
  apiStartSignupPayment,
  apiVenmoSent,
  apiZelleSent,
  type PaymentOptions,
} from '../../api/events';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { promptReport } from '../../utils/moderation';
import { getActiveShare, shareWindow, stopLiveShare } from '../../location/liveShare';
import { colors, layout, radii, spacing, typography } from '../../theme';
import type { EventSignup, MemberSummary, PaymentMethod, SignupRole, SurfEvent } from '../../types';

/** Share of the outing photo's height trimmed off the top, and again off the bottom. */
const IMAGE_TRIM = 0.1;
/** How far the host/details row and the Going roster sit in from the page's left edge. */
const INDENT = 12;
const ROSTER_AVATAR = 88;
/** Size of each host photo when an outing has two hosts (one host keeps the 100pt photo). */
const PAIR_AVATAR = 84;
/** With two hosts, how far the pair sits left of the description's edge, for a bit more room. */
const PAIR_SHIFT_LEFT = 8;
/** Extra space between the host photo and the outing details. */
const DETAILS_EXTRA_INDENT = 20;
/** Apple Pay merchant ID; must match merchantIdentifier in the Stripe plugin in app.config.js. */
const APPLE_PAY_MERCHANT_ID = 'merchant.com.surfclub.app';

/** Ways to pay outside the app, which a host confirms. */
type OfflineService = 'venmo' | 'zelle';
const OFFLINE_NAMES: Record<OfflineService, string> = { venmo: 'Venmo', zelle: 'Zelle' };
/** How someone paid, as shown to hosts: "Dana has paid by Zelle." */
const PAID_VIA_LABELS: Record<string, string> = {
  stripe: ' by card',
  venmo: ' by Venmo',
  zelle: ' by Zelle',
  other: ' in cash',
};

export const EventSignupScreen = ({ navigation, route }: { navigation: any; route: any }) => {
  const { eventId } = route.params;
  const { user } = useAuth();
  // Signed out = guest browsing: outing details only. Who's going, joining, chat and reporting need an account.
  const isGuest = !user;
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [event, setEvent] = useState<SurfEvent | null>(null);
  const [signups, setSignups] = useState<EventSignup[]>([]);
  const [joining, setJoining] = useState(false);
  const [paying, setPaying] = useState(false);
  // How members can pay: card (Stripe, with Apple Pay on iPhone), the club's Venmo and/or Zelle, set by admins.
  const [paymentOptions, setPaymentOptions] = useState<PaymentOptions | null>(null);
  // Set while the member is off paying in Venmo or their bank's app, so we can ask whether they
  // sent it when they come back.
  const awaitingOffline = useRef<OfflineService | null>(null);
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

  useEffect(() => {
    if (!isGuest) apiGetPaymentOptions().then(setPaymentOptions).catch(() => {});
  }, [isGuest]);

  // Whether this phone is currently sharing "on my way" for this outing (refreshes when coming back from the map).
  const [sharingHere, setSharingHere] = useState(false);
  useEffect(() => {
    const check = () => getActiveShare().then((share) => setSharingHere(share?.eventId === eventId));
    check();
    return navigation.addListener('focus', check);
  }, [navigation, eventId]);

  const mySignup = signups.find((s) => s.user_id === user?.id);
  // The owner or the co-host: both run the outing the same way.
  const isHost = !!user && (event?.user_id === user.id || event?.co_host_id === user.id);
  // Admins can edit any outing, not just their own.
  const canEdit = isHost || !!user?.is_admin;

  // Surfers and spectators pay different prices.
  const priceFor = (role: SignupRole | undefined) =>
    !event ? 0 : role === 'spectator' ? event.spectator_price : event.price;
  const myPrice = priceFor(mySignup?.role);

  const handleJoin = async (role: SignupRole = 'surfer') => {
    if (!event) return;
    setJoining(true);
    try {
      await apiCreateSignup(event.id, role);
      await load();
    } catch (error) {
      Alert.alert('Could not join', toApiError(error).message);
    } finally {
      setJoining(false);
    }
  };

  // Pays for a spot the member already has, through Stripe's card sheet.
  const payByCard = async () => {
    if (!event || !mySignup) return;
    setPaying(true);
    try {
      const checkout = await apiStartSignupPayment(mySignup.id);

      // The API says which Stripe account (test or live) to use, so the app needs no key of its own.
      await initStripe({ publishableKey: checkout.publishable_key, merchantIdentifier: APPLE_PAY_MERCHANT_ID });
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: checkout.client_secret,
        merchantDisplayName: 'Wakesurf Club',
        // Shows Apple Pay above the card form on iPhones with a card in Wallet.
        applePay: { merchantCountryCode: 'US' },
        primaryButtonLabel: `Pay $${myPrice}`,
      });
      if (initError) throw new Error(initError.message);

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert('Payment failed', presentError.message);
        }
        return;
      }

      try {
        await apiConfirmSignupPayment(mySignup.id, checkout.payment_intent_id);
      } catch {
        // The card was charged; Stripe also tells the API directly, so the spot still gets
        // marked paid. Reloading below picks it up if that has already happened.
      }
      await load();
      Alert.alert('Thanks!', "You're paid for this outing.");
    } catch (error) {
      Alert.alert('Could not pay', toApiError(error).message);
    } finally {
      setPaying(false);
    }
  };

  // Opens Venmo with the club's username, the price and a note filled in. Venmo can't tell the
  // app whether it went through, so the member says so when they come back (see below).
  const payByVenmo = async () => {
    const username = paymentOptions?.venmo_username;
    if (!event || !username) return;
    const note = `${event.title}${user ? ` – ${user.first_name}` : ''}`;
    const query = `txn=pay&amount=${encodeURIComponent(String(myPrice))}&note=${encodeURIComponent(note)}`;
    awaitingOffline.current = 'venmo';
    try {
      await Linking.openURL(`venmo://paycharge?${query}&recipients=${encodeURIComponent(username)}`);
    } catch {
      // No Venmo app: the web link opens Venmo's site, which offers the app or a browser checkout.
      try {
        await Linking.openURL(`https://venmo.com/${encodeURIComponent(username)}?${query}`);
      } catch {
        awaitingOffline.current = null;
        Alert.alert("Couldn't open Venmo", `Send $${myPrice} to @${username} on Venmo, with the note "${note}".`);
      }
    }
  };

  // Tells the hosts the member sent a Venmo or Zelle payment, for them to check and confirm.
  const markOfflineSent = useCallback(
    async (service: OfflineService) => {
      if (!mySignup) return;
      try {
        await (service === 'venmo' ? apiVenmoSent(mySignup.id) : apiZelleSent(mySignup.id));
        await load();
        Alert.alert('Thanks!', `The hosts will confirm your payment once it shows up in ${OFFLINE_NAMES[service]}.`);
      } catch (error) {
        Alert.alert('Could not update', toApiError(error).message);
      }
    },
    [mySignup, load],
  );

  // Zelle has no link that opens a payment, so the app shows who to pay, copies it, and the
  // member sends it from their bank's app. They say so when they come back (see below).
  const payByZelle = () => {
    const recipient = paymentOptions?.zelle_recipient;
    if (!event || !recipient) return;
    const memo = `${event.title}${user ? ` – ${user.first_name}` : ''}`;
    Alert.alert(
      'Pay with Zelle',
      `Send $${myPrice} to ${recipient} with Zelle in your bank's app, with the memo "${memo}".`,
      [
        {
          text: `Copy ${recipient}`,
          onPress: async () => {
            await Clipboard.setStringAsync(recipient);
            awaitingOffline.current = 'zelle';
            Alert.alert('Copied', `${recipient} is copied. Open your bank's app and send $${myPrice} with Zelle, then come back here.`);
          },
        },
        { text: 'I already sent it', onPress: () => markOfflineSent('zelle') },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  // Back from Venmo or the bank's app: ask whether they sent it, and if so let the hosts know.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const service = awaitingOffline.current;
      if (state !== 'active' || !service || !event || !mySignup) return;
      awaitingOffline.current = null;
      Alert.alert('Did you send it?', `Did you send $${myPrice} on ${OFFLINE_NAMES[service]}?`, [
        { text: 'Not yet', style: 'cancel' },
        { text: 'Yes, I sent it', onPress: () => markOfflineSent(service) },
      ]);
    });
    return () => sub.remove();
  }, [event, mySignup, myPrice, markOfflineSent]);

  // The ways to pay shown in the Pay For Outing section, depending on what the club has set up:
  // card (with Apple Pay on iPhone), Venmo and/or Zelle, limited to what the hosts accept for
  // this outing (no list means every way).
  const accepts = (m: PaymentMethod) => !event?.payment_methods?.length || event.payment_methods.includes(m);
  const payMethods: { key: PaymentMethod; title: string; onPress: () => void }[] = [];
  if ((paymentOptions?.card ?? true) && accepts('card')) {
    payMethods.push({ key: 'card', title: Platform.OS === 'ios' ? 'Pay with Card or Apple Pay' : 'Pay with Card', onPress: payByCard });
  }
  if (paymentOptions?.venmo_username && accepts('venmo')) payMethods.push({ key: 'venmo', title: 'Pay with Venmo', onPress: payByVenmo });
  if (paymentOptions?.zelle_recipient && accepts('zelle')) payMethods.push({ key: 'zelle', title: 'Pay with Zelle', onPress: payByZelle });

  // Hosts and admins confirm Venmo, Zelle (or cash) payments from the Going list.
  const setPaid = async (signup: EventSignup, paid: boolean, via: 'venmo' | 'zelle' | 'other' = 'venmo') => {
    try {
      if (paid) await apiMarkPaid(signup.id, via);
      else await apiMarkUnpaid(signup.id);
      await load();
    } catch (error) {
      Alert.alert('Could not update payment', toApiError(error).message);
    }
  };

  // Tapping someone while managing Going: payment options on paid outings, then removal.
  const manageMember = (signup: EventSignup) => {
    if (!event || priceFor(signup.role) <= 0) {
      confirmRemove(signup);
      return;
    }
    const name = signup.user?.first_name ?? 'This member';
    const status = signup.paid
      ? `${name} has paid${PAID_VIA_LABELS[signup.paid_via ?? ''] ?? ''}.`
      : signup.zelle_sent_at
        ? `${name} said they sent Zelle on ${dayjs(signup.zelle_sent_at).format('MMM D')}. Check Zelle before confirming.`
        : signup.venmo_sent_at
          ? `${name} said they sent Venmo on ${dayjs(signup.venmo_sent_at).format('MMM D')}. Check Venmo before confirming.`
          : `${name} hasn't paid yet.`;
    const actions: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [];
    if (!signup.paid) {
      // Zelle first when that's what they said they sent; otherwise Venmo first, as before.
      const venmo = { text: 'Mark Paid (Venmo)', onPress: () => setPaid(signup, true, 'venmo') };
      const zelle = { text: 'Mark Paid (Zelle)', onPress: () => setPaid(signup, true, 'zelle') };
      if (signup.zelle_sent_at) actions.push(zelle, venmo);
      else actions.push(venmo, zelle);
      actions.push({ text: 'Mark Paid (Cash)', onPress: () => setPaid(signup, true, 'other') });
    } else if (signup.paid_via !== 'stripe') {
      actions.push({ text: 'Mark as Unpaid', onPress: () => setPaid(signup, false) });
    }
    actions.push({ text: 'Remove from Outing', style: 'destructive', onPress: () => confirmRemove(signup) });
    actions.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(signup.user ? `${signup.user.first_name} ${signup.user.last_name ?? ''}`.trim() : 'Member', status, actions);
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

  const leave = async () => {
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

  // Paid spots aren't refunded, so make sure that's clear before giving one up.
  const handleLeave = () => {
    if (!mySignup?.paid) {
      leave();
      return;
    }
    Alert.alert('Leave this outing?', "Your payment for this outing won't be refunded.", [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
  };

  // Show the outing's title in the header, next to the back button. With no photo to put the
  // edit button on, the organizer's (or admin's) pencil goes on the right of the header instead.
  useLayoutEffect(() => {
    navigation.setOptions({
      title: event?.title ?? '',
      headerRight:
        event && canEdit && !event.picture_url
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
  }, [navigation, event, canEdit]);

  if (!event) return null;

  // Guests don't load the roster, so they go by the count the outing itself reports.
  // Surfers and spectators fill up separately; 0 spectator spots means surfers only.
  const hasSpectators = event.spectator_spots > 0;
  const surferFull = event.spots_taken >= event.number_of_spots;
  const spectatorFull = event.spectator_spots_taken >= event.spectator_spots;
  const isFull = surferFull && (!hasSpectators || spectatorFull);
  const isPaid = myPrice > 0;
  const priceLabel = (price: number) => (price > 0 ? `$${price}` : 'Free');
  // Going lists guests only. The hosts are already shown above, so leaving them out (even if
  // they also tapped I'm Going) makes it clear who's coming along.
  const isEventHost = (userId: number) => userId === event.user_id || userId === event.co_host_id;
  const roster = signups.filter((s) => !isEventHost(s.user_id));
  // Either host (or an admin) can take anyone off the list.
  const canManage = !isGuest && (isHost || !!user?.is_admin);
  const removable = (s: EventSignup) => !isEventHost(s.user_id);
  const hosts = [event.organizer, event.co_host].filter((h): h is MemberSummary => !!h);
  const coHosted = hosts.length === 2;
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
            {canEdit && <EditButton onPress={editOuting} style={styles.editOnImage} />}
          </View>
        )}
        <View style={styles.content}>

          {/* Host on the left, outing details on the right, to keep the page short. */}
          <View style={styles.summaryRow} onLayout={(e) => setSummaryWidth(e.nativeEvent.layout.width)}>
            {hosts.length > 0 && (
              <View style={[styles.organizer, coHosted && styles.organizerPair]}>
                {/* One photo per host, side by side when there are two. Each opens that host's profile. */}
                <View style={styles.hostPhotos}>
                  {hosts.map((host) => (
                    <TouchableOpacity
                      key={host.id}
                      disabled={isGuest}
                      accessibilityLabel={`${host.first_name}'s profile`}
                      onPress={() =>
                        navigation.navigate('UserProfile', {
                          userId: host.id,
                          firstName: host.first_name,
                          image: host.images.image_1,
                        })
                      }
                    >
                      {host.images.image_1 ? (
                        <Image source={{ uri: host.images.image_1 }} style={[styles.organizerAvatar, coHosted && styles.pairAvatar]} />
                      ) : (
                        <View style={[styles.organizerAvatar, coHosted && styles.pairAvatar]} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.organizerText}>Hosted by</Text>
                <Text style={styles.organizerName} numberOfLines={2}>
                  {hosts.map((h) => h.first_name).join(' & ')}
                </Text>
              </View>
            )}

            {/* Start the details a little right of where the second Going photo starts, for breathing room from the host photo. */}
            <View
              style={[
                styles.details,
                // With two hosts their photos take up more room, so the details just sit beside them.
                summaryWidth > 0 && {
                  paddingLeft: coHosted
                    ? spacing.md
                    : Math.max(0, (summaryWidth / 3 - ROSTER_AVATAR) / 2) + DETAILS_EXTRA_INDENT,
                },
              ]}
            >
              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={16} color={colors.ocean} />
                <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>{formatEventDate(event.start_time)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="time-outline" size={16} color={colors.ocean} />
                <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>{formatEventTimeRange(event.start_time, event.end_time)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={16} color={colors.ocean} />
                <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>{event.location}</Text>
              </View>
              {hasSpectators ? (
                // One line per group: spots taken and that group's price.
                <>
                  <View style={styles.metaRow}>
                    <Ionicons name="water-outline" size={16} color={colors.ocean} />
                    <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>
                      {event.spots_taken}/{event.number_of_spots} surfers - {priceLabel(event.price)}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Ionicons name="sunny-outline" size={16} color={colors.ocean} />
                    <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>
                      {event.spectator_spots_taken}/{event.spectator_spots} spectators - {priceLabel(event.spectator_price)}
                    </Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.metaRow}>
                    <Ionicons name="people-outline" size={16} color={colors.ocean} />
                    <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>
                      {event.spots_taken}/{event.number_of_spots} spots taken
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Ionicons name="cash-outline" size={16} color={colors.ocean} />
                    <Text style={[styles.metaText, coHosted && styles.metaTextPair]}>
                      {event.price > 0 ? `$${event.price} per person` : 'Free'}
                    </Text>
                  </View>
                </>
              )}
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

          {!isGuest && !isHost && !mySignup && !hasSpectators && (
            <>
              <Button
                title={isFull ? 'Outing Full' : "I'm Going"}
                onPress={() => handleJoin('surfer')}
                loading={joining}
                disabled={isFull}
                style={styles.spaced}
              />
              {!isFull && <Text style={styles.notCharged}>You will not be charged at this time.</Text>}
            </>
          )}

          {/* Outings with spectator spots: pick how you're coming, each with its own price. */}
          {!isGuest && !isHost && !mySignup && hasSpectators && (
            <>
              <Text style={styles.joinHeading}>How are you coming?</Text>
              <View style={styles.roleRow}>
                <RoleOption
                  title="Surfer"
                  icon="water-outline"
                  price={priceLabel(event.price)}
                  spotsLeft={event.number_of_spots - event.spots_taken}
                  disabled={surferFull || joining}
                  onPress={() => handleJoin('surfer')}
                />
                <RoleOption
                  title="Spectator"
                  icon="sunny-outline"
                  price={priceLabel(event.spectator_price)}
                  spotsLeft={event.spectator_spots - event.spectator_spots_taken}
                  disabled={spectatorFull || joining}
                  onPress={() => handleJoin('spectator')}
                />
              </View>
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
                  accessibilityLabel={isManaging && removable(item) ? `Manage ${item.user?.first_name}` : undefined}
                  onPress={() => {
                    if (isManaging && removable(item)) {
                      manageMember(item);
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
                    {/* A blue ring marks members who've paid for their spot. */}
                    <View style={[styles.avatarRing, item.paid && styles.avatarRingPaid]}>
                      {item.user?.images.image_1 ? (
                        <Image source={{ uri: item.user.images.image_1 }} style={styles.rosterAvatar} />
                      ) : (
                        <View style={[styles.rosterAvatar, styles.rosterAvatarPlaceholder]} />
                      )}
                    </View>
                    {isManaging && removable(item) && (
                      <View style={styles.removeBadge}>
                        <Ionicons name="close" size={16} color={colors.white} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.rosterName}>{item.user?.first_name}</Text>
                  {item.role === 'spectator' && <Text style={styles.spectatorTag}>Spectator</Text>}
                  {/* Hosts see who says they've sent Venmo or Zelle, so they know whom to confirm. */}
                  {canManage && !item.paid && (item.zelle_sent_at || item.venmo_sent_at) && (
                    <Text style={styles.venmoSent}>{item.zelle_sent_at ? 'Zelle sent' : 'Venmo sent'}</Text>
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.emptyRoster}>No one is going yet.</Text>}
            />
          )}

          {(mySignup || isHost) && (sharingHere || shareWindow(event).isOpen) && (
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

          {(mySignup || isHost) && (
            <Button
              title="Group Chat"
              variant="secondary"
              onPress={() => navigation.navigate('GroupChat', { eventId: event.id, title: event.title, image: event.picture_url })}
              style={styles.spaced}
            />
          )}

          {mySignup && !isHost && isPaid && !mySignup.paid && (
            <>
              <Text style={styles.payTitle}>Pay For Outing · ${myPrice}</Text>
              {payMethods.map((m, i) => (
                <Button
                  key={m.key}
                  title={m.title}
                  variant={i === 0 ? 'primary' : 'secondary'}
                  onPress={m.onPress}
                  loading={m.key === 'card' && paying}
                  disabled={paying}
                  style={styles.payButton}
                />
              ))}
              {(mySignup.zelle_sent_at || mySignup.venmo_sent_at) && (
                <Text style={styles.notCharged}>
                  You said you sent {mySignup.zelle_sent_at ? 'Zelle' : 'Venmo'}. A host will confirm it soon.
                </Text>
              )}
            </>
          )}

          {mySignup && !isHost && (
            <Button title="Cancel My Spot" variant="danger" onPress={handleLeave} style={styles.spaced} />
          )}

          {!isGuest && !isHost && (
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

/** One of the "How are you coming?" choices: surfer or spectator, with its price and spots left. */
const RoleOption = ({
  title,
  icon,
  price,
  spotsLeft,
  disabled,
  onPress,
}: {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  price: string;
  spotsLeft: number;
  disabled: boolean;
  onPress: () => void;
}) => {
  const full = spotsLeft <= 0;
  return (
    <TouchableOpacity
      style={[styles.roleOption, disabled && styles.roleOptionDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={full ? `${title}: full` : `Join as ${title.toLowerCase()}, ${price}`}
    >
      <Ionicons name={icon} size={26} color={full ? colors.slate : colors.ocean} />
      <Text style={styles.roleTitle}>{title}</Text>
      <Text style={[styles.rolePrice, full && styles.roleMuted]}>{price}</Text>
      <Text style={styles.roleSpots}>{full ? 'Full' : `${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} left`}</Text>
    </TouchableOpacity>
  );
};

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
  organizerName: { ...typography.body, fontWeight: '700', textAlign: 'center' },
  // Two hosts only: the column hugs the two photos, so the left photo lines up with the
  // description's left edge and the photos can be bigger. Names stay centered under the pair.
  organizerPair: { width: 'auto', marginLeft: -PAIR_SHIFT_LEFT },
  // The gap only matters with two hosts: it's the space before the co-host's photo.
  hostPhotos: { flexDirection: 'row', gap: spacing.xs + 3 },
  pairAvatar: { width: PAIR_AVATAR, height: PAIR_AVATAR, borderRadius: PAIR_AVATAR / 2 },
  // Line the details up with the host photo (same height), not the photo plus the name under it.
  details: { flex: 1, gap: spacing.xs, minHeight: 100, justifyContent: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { ...typography.body, color: colors.slate, flex: 1 },
  // Two hosts only: the details beside the photos get less room, so their text is 2pt smaller.
  metaTextPair: { fontSize: typography.body.fontSize - 2 },
  description: { ...typography.body, marginTop: spacing.md, marginLeft: INDENT },
  spaced: { marginTop: spacing.md },
  notCharged: { ...typography.caption, textAlign: 'center', marginTop: spacing.xs },
  payTitle: { ...typography.heading, marginTop: spacing.lg, marginBottom: spacing.xs },
  payButton: { marginTop: spacing.sm },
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
  // Same size whether paid or not, so the grid doesn't shift when someone pays.
  avatarRing: { padding: 3, borderRadius: ROSTER_AVATAR / 2 + 6, borderWidth: 3, borderColor: 'transparent' },
  avatarRingPaid: { borderColor: colors.lake },
  rosterName: { ...typography.body, textAlign: 'center' },
  spectatorTag: { ...typography.caption, color: colors.slate, fontWeight: '600', marginTop: -2 },
  joinHeading: { ...typography.heading, marginTop: spacing.lg, marginBottom: spacing.sm },
  roleRow: { flexDirection: 'row', gap: spacing.md },
  roleOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: colors.ocean,
    backgroundColor: colors.white,
    gap: 2,
  },
  roleOptionDisabled: { opacity: 0.5, borderColor: colors.border },
  roleTitle: { ...typography.body, fontWeight: '700', marginTop: spacing.xs },
  rolePrice: { fontSize: 24, fontWeight: '800', color: colors.ocean },
  roleMuted: { color: colors.slate },
  roleSpots: { ...typography.caption },
  venmoSent: { ...typography.caption, color: colors.lake, fontWeight: '700', marginTop: -2 },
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
