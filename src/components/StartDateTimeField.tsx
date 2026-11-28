import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import { colors, radii, spacing, typography } from '../theme';

interface Props {
  value: Date;
  onChange: (value: Date) => void;
}

/**
 * When an outing starts. iOS has a combined date-and-time picker; Android only has separate
 * date and time dialogs (its "datetime" mode silently shows the date dialog alone, so the time
 * could never be set there), so on Android we open the date dialog, then the time dialog.
 */
export const StartDateTimeField = ({ value, onChange }: Props) => {
  const [showIosPicker, setShowIosPicker] = useState(false);

  const open = () => {
    if (Platform.OS !== 'android') {
      setShowIosPicker(true);
      return;
    }
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      onChange: (dateEvent, date) => {
        if (dateEvent.type !== 'set' || !date) return;
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          onChange: (timeEvent, time) => {
            // Back out of the time dialog and the new date still applies, at the old time of day.
            const chosen = timeEvent.type === 'set' && time ? time : value;
            onChange(dayjs(date).hour(chosen.getHours()).minute(chosen.getMinutes()).second(0).toDate());
          },
        });
      },
    });
  };

  return (
    <View>
      <TouchableOpacity style={styles.button} onPress={open} accessibilityRole="button">
        <Text style={styles.label}>Date &amp; Time</Text>
        <Text style={styles.value}>{dayjs(value).format('MMM D, YYYY · h:mm A')}</Text>
      </TouchableOpacity>
      {showIosPicker && (
        <DateTimePicker
          value={value}
          mode="datetime"
          onChange={(_, date) => {
            if (date) onChange(date);
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 50,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  label: { ...typography.caption },
  value: { ...typography.body, marginTop: 2 },
});
