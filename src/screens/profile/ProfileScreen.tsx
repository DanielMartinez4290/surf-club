import React, { useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { PhotoBackdrop } from '../../components/PhotoBackdrop';
import { useTabBarSpace } from '../../navigation/tabBar';
import { ageFromBirthday } from '../../utils/age';
import { colors, spacing } from '../../theme';

// Sunset photo behind the profile, with the club logo built into its top.
const PROFILE_BG = require('../../../assets/profile-bg.png');

/** The photo card's width, as a share of the screen. */
const CARD_WIDTH_SHARE = 0.6867;
/** Where the photo card starts, as a share of the screen's height: just below the logo. */
const CARD_TOP_SHARE = 0.265;
/** The teal of the wave mark between the name and the bio. */
const WAVE_TEAL = '#2BA8AD';

// Navigates into RootStack screens (EditProfile, AdminDashboard) even though this
// screen itself lives in the nested tab navigator — kept loosely typed rather than
// wiring a full CompositeScreenProps chain for a one-field navigation prop.
export const ProfileScreen = ({ navigation }: { navigation: any }) => {
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const [activeIndex, setActiveIndex] = useState(0);

  if (!user) return null;

  const cardSize = Math.round(width * CARD_WIDTH_SHARE);

  const photos = [
    user.images.image_1,
    user.images.image_2,
    user.images.image_3,
    user.images.image_4,
    user.images.image_5,
    user.images.image_6,
  ].filter((uri): uri is string => !!uri);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveIndex(Math.round(e.nativeEvent.contentOffset.x / cardSize));
  };

  return (
    <PhotoBackdrop source={PROFILE_BG}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          // Start the card just below the logo in the background, and leave room for the tab bar.
          { paddingTop: height * CARD_TOP_SHARE, paddingBottom: tabBarSpace + spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, { width: cardSize, height: cardSize }]}>
          {photos.length > 0 ? (
            <>
              {/* Each slide is sized explicitly: percentage widths can't resolve inside a horizontal ScrollView. */}
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={handleScroll}
                scrollEventThrottle={16}
              >
                {photos.map((uri, index) => (
                  <Image key={index} source={{ uri }} style={{ width: cardSize, height: cardSize }} contentFit="cover" />
                ))}
              </ScrollView>
              {photos.length > 1 && (
                <View style={styles.dots}>
                  {photos.map((_, index) => (
                    <View key={index} style={[styles.dot, index === activeIndex && styles.dotActive]} />
                  ))}
                </View>
              )}
            </>
          ) : (
            <View style={styles.placeholder}>
              <Text style={styles.initial}>{user.first_name?.[0] ?? '?'}</Text>
            </View>
          )}
        </View>

        <Text style={styles.name}>
          {user.first_name}
          {user.birthday ? `, ${ageFromBirthday(user.birthday)}` : ''}
        </Text>

        {/* A line, a small wave, a line: separates the name from the bio. */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <MaterialCommunityIcons name="waves" size={26} color={WAVE_TEAL} />
          <View style={styles.dividerLine} />
        </View>

        {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}
      </ScrollView>

      {/* Stays put while the page scrolls. */}
      <TouchableOpacity
        style={[styles.editButton, { top: insets.top + spacing.lg }]}
        onPress={() => navigation.navigate('EditProfile')}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Edit profile"
      >
        <Ionicons name="create-outline" size={22} color={colors.white} />
      </TouchableOpacity>
    </PhotoBackdrop>
  );
};

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingHorizontal: spacing.lg },
  card: {
    borderRadius: 28,
    borderWidth: 3,
    borderColor: colors.white,
    overflow: 'hidden',
    backgroundColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 72, color: colors.ocean, fontWeight: '700' },
  dots: {
    position: 'absolute',
    bottom: spacing.sm,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { backgroundColor: colors.white, width: 16 },
  name: {
    color: colors.white,
    fontSize: 34,
    fontWeight: '800',
    marginTop: spacing.lg,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 8,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, width: '80%', marginTop: spacing.md },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  bio: {
    color: colors.white,
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
    marginTop: spacing.md,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 6,
  },
  editButton: {
    position: 'absolute',
    right: spacing.lg,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6,30,36,0.25)',
    borderWidth: 1.5,
    borderColor: colors.white,
  },
});
