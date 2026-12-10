import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../theme';

interface Props {
  title: string;
  onPress: () => void;
  /** teal: the main action, a teal gradient pill. outline: white-outlined pill over a photo. */
  variant?: 'teal' | 'outline';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

// A lighter teal than `ocean`, for the top of the gradient.
const TEAL_LIGHT = '#1E8E92';

/** Large rounded button for the photo-backed sign-in screens. */
export const PillButton = ({ title, onPress, variant = 'teal', icon, loading, disabled, style }: Props) => {
  const content = loading ? (
    <ActivityIndicator color={colors.white} />
  ) : (
    <>
      {icon && <Ionicons name={icon} size={24} color={colors.white} style={styles.icon} />}
      <Text style={styles.label}>{title}</Text>
    </>
  );

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[variant === 'teal' && styles.shadow, (disabled || loading) && styles.disabled, style]}
    >
      {variant === 'teal' ? (
        <LinearGradient
          colors={[TEAL_LIGHT, colors.ocean]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.pill, styles.tealRim]}
        >
          {content}
        </LinearGradient>
      ) : (
        <View style={[styles.pill, styles.outline]}>{content}</View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  shadow: {
    borderRadius: radii.pill,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  pill: {
    height: 58,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  tealRim: { borderWidth: 1.5, borderColor: 'rgba(64,196,196,0.75)' },
  outline: { borderWidth: 2, borderColor: colors.white, backgroundColor: 'rgba(6,30,36,0.2)' },
  icon: { marginRight: spacing.md },
  label: { color: colors.white, fontSize: 18, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
