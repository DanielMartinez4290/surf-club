import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';
import { colors } from '../theme';

interface Props {
  source: ImageSourcePropType;
  children: React.ReactNode;
  /**
   * cover (default): fill the screen, trimming whatever doesn't fit.
   * width: fit the photo to the screen's width and pin it to the top, so a photo that's
   * wider than the screen keeps its edges (and its logo) intact. Below it, the dark fade
   * runs into the background color.
   */
  fit?: 'cover' | 'width';
}

// Full-screen photo behind the sign-in screens, with a dark fade over the bottom half so
// white text and buttons read clearly. The club logo is part of each photo.
//
// The photos have no @2x/@3x variants, so they're sized from the window rather than left to
// their intrinsic (pixel) size, which React Native would treat as points.
export const PhotoBackdrop = ({ source, children, fit = 'cover' }: Props) => {
  const { width, height } = useWindowDimensions();
  const asset = Image.resolveAssetSource(source);
  const photoHeight = fit === 'width' && asset?.width ? (width * asset.height) / asset.width : height;

  // White status bar text over the sky while this screen is the one showing. Expo stacks
  // StatusBar settings, so when this one goes away the app's dark default comes back, whatever
  // order screens focus and blur in.
  const isFocused = useIsFocused();

  return (
    <View style={styles.container}>
      {isFocused && <StatusBar style="light" />}
      <Image source={source} style={{ position: 'absolute', top: 0, left: 0, width, height: photoHeight }} resizeMode="cover" />
      <LinearGradient
        colors={['transparent', 'rgba(6,30,36,0.55)', 'rgba(6,30,36,0.85)']}
        locations={[0, 0.45, 1]}
        style={styles.overlay}
      />
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.oceanDark },
  overlay: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%' },
});
