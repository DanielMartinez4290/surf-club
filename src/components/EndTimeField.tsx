import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import { colors, radii, spacing, typography } from '../theme';

interface Props {
  /** The chosen end clock time (only hours and minutes are used), or null for no end time. */
  value: Date | null;
  onChange: (value: Date | null) => void;
  /** Start of the outing, used as the picker's starting point when no end time is set yet. */
  start: Date;
}

/** Optional end time for an outing, on the same day as its start. */
export const EndTimeField = ({ value, onChange, start }: Props) => {
  const [showPicker, setShowPicker] = useState(false);

  return (
    <View>
      <TouchableOpacity style={styles.button} onPress={() => setShowPicker(true)} accessibilityRole="button">
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>End Time (optional)</Text>
          <Text style={[styles.value, !value && styles.placeholder]}>
            {value ? dayjs(value).format('h:mm A') : 'Add an end time'}
          </Text>
        </View>
        {value && (
          <Pressable
            onPress={() => {
              onChange(null);
              setShowPicker(false);
            }}
            hitSlop={10}
            accessibilityLabel="Remove end time"
          >
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        )}
      </TouchableOpacity>
      {showPicker && (
        <DateTimePicker
          value={value ?? dayjs(start).add(2, 'hour').toDate()}
          mode="time"
          minuteInterval={5}
          onChange={(event, date) => {
            setShowPicker(Platform.OS === 'ios');
            if (event.type === 'set' && date) onChange(date);
          }}
        />
      )}
    </View>
  );
};

/**
 * The end time to send to the API: the end clock time on the start's day, or null.
 * Returns 'before-start' when the end isn't after the start.
 */
export const endTimeForSave = (start: Date, end: Date | null): string | null | 'before-start' => {
  if (!end) return null;
  const combined = dayjs(start).hour(end.getHours()).minute(end.getMinutes()).second(0);
  if (!combined.isAfter(dayjs(start))) return 'before-start';
  return combined.format('YYYY-MM-DD HH:mm:ss');
};

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.md,
  },
  label: { ...typography.caption },
  value: { ...typography.body, marginTop: 2 },
  placeholder: { color: colors.slate },
  clear: { color: colors.ocean, fontSize: 15, fontWeight: '700' },
});
