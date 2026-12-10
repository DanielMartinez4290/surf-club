import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiGetPaymentOptions } from '../api/events';
import { colors, radii, spacing, typography } from '../theme';
import type { PaymentMethod } from '../types';

const LABELS: Record<PaymentMethod, string> = {
  card: Platform.OS === 'ios' ? 'Card / Apple Pay' : 'Card',
  venmo: 'Venmo',
  zelle: 'Zelle',
};

/**
 * Which ways members may pay for an outing. Only the ways the club has set up are offered.
 * `value` null means every way the club takes, which is also what's saved when all are left on.
 */
export const PaymentMethodsField = ({
  value,
  onChange,
}: {
  value: PaymentMethod[] | null;
  onChange: (methods: PaymentMethod[] | null) => void;
}) => {
  const [available, setAvailable] = useState<PaymentMethod[] | null>(null);

  useEffect(() => {
    apiGetPaymentOptions()
      .then((o) => {
        const list: PaymentMethod[] = [];
        if (o.card) list.push('card');
        if (o.venmo_username) list.push('venmo');
        if (o.zelle_recipient) list.push('zelle');
        setAvailable(list);
      })
      .catch(() => setAvailable(['card', 'venmo', 'zelle']));
  }, []);

  // Nothing to choose between until the club takes more than one way to pay.
  if (!available || available.length < 2) return null;

  const isOn = (m: PaymentMethod) => value === null || value.includes(m);

  const toggle = (m: PaymentMethod) => {
    const current = available.filter(isOn);
    const next = isOn(m) ? current.filter((x) => x !== m) : [...current, m];
    // Members need at least one way to pay.
    if (next.length === 0) return;
    onChange(available.every((x) => next.includes(x)) ? null : next);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Accepted Payment Methods</Text>
      <View style={styles.row}>
        {available.map((m) => {
          const on = isOn(m);
          return (
            <TouchableOpacity
              key={m}
              onPress={() => toggle(m)}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={on ? colors.white : colors.slate} />
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{LABELS[m]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: { ...typography.caption, marginBottom: spacing.xs, color: colors.slate },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  chipOn: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  chipText: { ...typography.body, fontSize: 14, color: colors.slate },
  chipTextOn: { color: colors.white, fontWeight: '600' },
});
