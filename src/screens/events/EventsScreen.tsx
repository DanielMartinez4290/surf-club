import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { PhotoBackdrop } from '../../components/PhotoBackdrop';
import { useTabBarSpace } from '../../navigation/tabBar';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Callout, Marker } from 'react-native-maps';
import { type Coords, distanceMiles, formatMiles, getCurrentCoords, hasCoords } from '../../location/geo';
import { parseEventTime } from '../../utils/eventTime';
import { apiGetEvents } from '../../api/events';
import { useAuth } from '../../context/AuthContext';
import { colors, layout, radii, spacing, typography } from '../../theme';
import type { SurfEvent } from '../../types';

// Sunset photo behind the outings, with the club logo in its top-left corner, beside the
// buttons. It's wider than a phone screen, so it's fitted to the width (see PhotoBackdrop).
const EVENTS_BG = require('../../../assets/events-bg.png');

/** Where the outings (or the map) start, as a share of the screen's height: just below the logo. */
const CONTENT_TOP_SHARE = 0.16;
/** Size of the round map and add buttons in the header. */
const HEADER_BUTTON = 42;
/** A brighter teal for prices over the dark photo. */
const PRICE_TEAL = '#3CC6C4';
/** Cream for the map button. */
const CREAM = '#F7F1E6';

export const EventsScreen = ({ navigation }: { navigation: any }) => {
  // Room for the floating tab bar (none when browsing as a guest, outside the tabs).
  const tabBarSpace = useTabBarSpace();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Signed out, this is the guest "Browse outings" screen: no creating outings, and a way back to sign in.
  const { user } = useAuth();
  const isGuest = !user;
  const [events, setEvents] = useState<SurfEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [myCoords, setMyCoords] = useState<Coords | null>(null);

  const hasLoaded = useRef(false);

  // 'quiet' reloads without a spinner and keeps the current list if the request fails.
  const load = useCallback(async (mode: 'initial' | 'refresh' | 'quiet' = 'initial') => {
    if (mode === 'refresh') setRefreshing(true);
    if (mode === 'initial') setLoading(true);
    try {
      const data = await apiGetEvents();
      setEvents(data);
    } catch {
      if (mode !== 'quiet') setEvents([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Reload whenever the tab comes back into view, so a new outing shows up and a
  // blocked member's outings are gone as soon as you return here.
  useFocusEffect(
    useCallback(() => {
      load(hasLoaded.current ? 'quiet' : 'initial');
      hasLoaded.current = true;
    }, [load])
  );

  const distanceTo = (event: SurfEvent) =>
    myCoords && hasCoords(event) ? distanceMiles(myCoords, event) : null;

  const pinned = events.filter(hasCoords);

  const renderItem = ({ item }: { item: SurfEvent }) => {
    const openOuting = () => navigation.navigate('EventSignup', { eventId: item.id });
    const miles = distanceTo(item);

    return (
      <TouchableOpacity style={styles.card} activeOpacity={0.92} onPress={openOuting}>
        {item.picture_url ? (
          <Image source={{ uri: item.picture_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.cardImagePlaceholder]}>
            <Ionicons name="boat-outline" size={56} color={colors.slate} />
          </View>
        )}
        {/* Darkens the bottom of the photo so the details read clearly over it. */}
        <LinearGradient
          colors={['transparent', 'rgba(6,30,36,0.6)', 'rgba(6,30,36,0.92)']}
          locations={[0, 0.45, 1]}
          style={styles.cardShade}
        />

        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <View style={styles.cardRow}>
            <Ionicons name="calendar-outline" size={20} color={colors.white} />
            <Text style={styles.cardMeta}>{parseEventTime(item.start_time).format('ddd, MMM D · h:mm A')}</Text>
          </View>
          <View style={styles.cardRow}>
            <Ionicons name="location-outline" size={20} color={colors.white} />
            <Text style={[styles.cardMeta, { flex: 1 }]} numberOfLines={1}>
              {item.location}
              {miles !== null ? ` · ${formatMiles(miles)}` : ''}
            </Text>
          </View>
          <View style={styles.cardFooter}>
            <View>
              <Text style={styles.price}>{item.price > 0 ? `$${item.price}` : 'Free'}</Text>
              {item.spectator_spots > 0 && (
                <Text style={styles.spectatorLine}>
                  Spectators {item.spectator_price > 0 ? `$${item.spectator_price}` : 'free'}
                </Text>
              )}
            </View>
            <View style={styles.spotsBlock}>
              <Text style={styles.spots}>
                {item.spots_taken}/{item.number_of_spots} {item.spectator_spots > 0 ? 'surfers' : 'spots'}
              </Text>
              {item.spectator_spots > 0 && (
                <Text style={styles.spectatorLine}>
                  {item.spectator_spots_taken}/{item.spectator_spots} spectators
                </Text>
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <PhotoBackdrop source={EVENTS_BG} fit="width">
    <SafeAreaView
      // The list scrolls behind the floating tab bar (it pads its own end); the map stops above it.
      style={[styles.container, view === 'map' && { paddingBottom: tabBarSpace }]}
      edges={tabBarSpace ? ['top', 'left', 'right'] : undefined}
    >
      {/* The club logo is part of the background photo, on the left of this row. */}
      <View style={styles.header}>
        <View>
          {isGuest && (
            <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={28} color={colors.white} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            onPress={() => setView(view === 'list' ? 'map' : 'list')}
            style={[styles.roundButton, styles.mapButton]}
            accessibilityRole="button"
            accessibilityLabel={view === 'list' ? 'Show map' : 'Show list'}
          >
            <Ionicons name={view === 'list' ? 'map-outline' : 'list'} size={21} color={colors.ocean} />
          </TouchableOpacity>
          {isGuest ? (
            <TouchableOpacity onPress={() => navigation.navigate('Welcome')} style={styles.signInButton}>
              <Text style={styles.signInText}>Sign in to join</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateEvent')}
              style={[styles.roundButton, styles.addButton]}
              accessibilityRole="button"
              accessibilityLabel="Create an outing"
            >
              <Ionicons name="add" size={26} color={colors.white} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Leaves the logo's tagline clear above the outings (or the map). */}
      <View style={{ height: Math.max(spacing.md, height * CONTENT_TOP_SHARE - insets.top - HEADER_BUTTON - spacing.xs) }} />

      {loading ? (
        <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.white} />
      ) : view === 'map' ? (
        <View style={styles.mapWrap}>
          <MapView
            style={StyleSheet.absoluteFill}
            showsUserLocation
            initialRegion={
              pinned[0]
                ? { latitude: pinned[0].latitude!, longitude: pinned[0].longitude!, latitudeDelta: 0.6, longitudeDelta: 0.6 }
                : // Austin
                  { latitude: 30.2672, longitude: -97.7431, latitudeDelta: 0.8, longitudeDelta: 0.8 }
            }
            onMapReady={() => {
              if (!myCoords) getCurrentCoords().then((c) => c && setMyCoords(c));
            }}
          >
            {pinned.map((e) => (
              <Marker key={e.id} coordinate={{ latitude: e.latitude!, longitude: e.longitude! }} pinColor={colors.coral}>
                <Callout onPress={() => navigation.navigate('EventSignup', { eventId: e.id })}>
                  <View style={styles.callout}>
                    <Text style={styles.calloutTitle} numberOfLines={1}>
                      {e.title}
                    </Text>
                    <Text style={styles.calloutMeta}>{parseEventTime(e.start_time).format('ddd, MMM D · h:mm A')}</Text>
                    <Text style={styles.calloutLink}>
                      View outing{distanceTo(e) !== null ? ` · ${formatMiles(distanceTo(e)!)} away` : ''}
                    </Text>
                  </View>
                </Callout>
              </Marker>
            ))}
          </MapView>
          {pinned.length < events.length && (
            <View style={styles.mapNote} pointerEvents="none">
              <Text style={styles.mapNoteText}>
                {events.length - pinned.length} outing{events.length - pinned.length === 1 ? '' : 's'} without a map pin
                {pinned.length === 0 ? '' : ' not shown'}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, { paddingBottom: tabBarSpace + spacing.lg }]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.white} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="boat-outline" size={56} color="rgba(255,255,255,0.7)" />
              <Text style={styles.emptyText}>
                {isGuest ? 'No upcoming outings right now. Check back soon.' : 'No outings yet. Be the first to create one.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
    </PhotoBackdrop>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    paddingTop: spacing.sm,
  },
  headerButtons: { flexDirection: 'row', gap: 10 },
  roundButton: {
    width: HEADER_BUTTON,
    height: HEADER_BUTTON,
    borderRadius: HEADER_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  mapButton: { backgroundColor: CREAM },
  addButton: { backgroundColor: colors.ocean },
  signInButton: {
    height: HEADER_BUTTON,
    paddingHorizontal: spacing.lg,
    borderRadius: HEADER_BUTTON / 2,
    backgroundColor: colors.ocean,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  mapWrap: {
    flex: 1,
    marginTop: spacing.md,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: colors.white,
  },
  callout: { width: 200, padding: 4, gap: 2 },
  calloutTitle: { ...typography.body, fontWeight: '700' },
  calloutMeta: { ...typography.caption },
  calloutLink: { ...typography.caption, color: colors.lake, fontWeight: '600', marginTop: 2 },
  mapNote: {
    position: 'absolute',
    bottom: spacing.md,
    alignSelf: 'center',
    backgroundColor: 'rgba(18,36,42,0.75)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  mapNoteText: { ...typography.caption, color: colors.white },
  list: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  // A square photo card with the details laid over its darkened bottom.
  card: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: colors.white,
    overflow: 'hidden',
    backgroundColor: colors.border,
    justifyContent: 'flex-end',
    marginBottom: spacing.lg,
  },
  cardImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  cardShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  cardBody: { padding: spacing.lg, paddingBottom: spacing.md },
  cardTitle: { color: colors.white, fontSize: 30, fontWeight: '800', marginBottom: spacing.xs },
  cardRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs, gap: spacing.sm },
  cardMeta: { color: colors.white, fontSize: 17 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  price: { color: PRICE_TEAL, fontSize: 30, fontWeight: '800' },
  spots: { color: 'rgba(255,255,255,0.9)', fontSize: 17 },
  spotsBlock: { alignItems: 'flex-end' },
  spectatorLine: { color: 'rgba(255,255,255,0.85)', fontSize: 15, marginTop: 2 },
  empty: { alignItems: 'center', marginTop: spacing.xxl, paddingHorizontal: spacing.xl },
  emptyText: { color: colors.white, fontSize: 16, textAlign: 'center', marginTop: spacing.md },
});
