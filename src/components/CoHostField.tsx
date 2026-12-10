import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { apiSearchMembers } from '../api/user';
import { toApiError } from '../api/client';
import { Button } from './Button';
import { TextField } from './TextField';
import { colors, radii, spacing, typography } from '../theme';
import type { MemberSummary } from '../types';

interface Props {
  value: MemberSummary | null;
  onChange: (member: MemberSummary | null) => void;
  /** The outing's owner, who can't also be its co-host. */
  ownerId?: number;
}

const Avatar = ({ member, size }: { member: MemberSummary; size: number }) =>
  member.images.image_1 ? (
    <Image source={{ uri: member.images.image_1 }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  ) : (
    <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name="person" size={size / 2} color={colors.slate} />
    </View>
  );

const fullName = (m: MemberSummary) => [m.first_name, m.last_name].filter(Boolean).join(' ');

/** Optional second host for an outing: shows who it is, or lets you search members to add one. */
export const CoHostField = ({ value, onChange, ownerId }: Props) => {
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<MemberSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Search as they type, waiting a moment so each keystroke isn't its own request.
  useEffect(() => {
    if (!picking) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      apiSearchMembers(search.trim())
        .then((members) => {
          if (cancelled) return;
          setResults(members.filter((m) => m.id !== ownerId));
          setError(null);
        })
        .catch((e) => !cancelled && setError(toApiError(e).message));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, picking, ownerId]);

  const close = () => {
    setPicking(false);
    setSearch('');
    setResults(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Co-host (optional)</Text>
      {value ? (
        <View style={styles.box}>
          <Avatar member={value} size={36} />
          <Text style={styles.name} numberOfLines={1}>
            {fullName(value)}
          </Text>
          <TouchableOpacity onPress={() => onChange(null)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.remove}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.box} onPress={() => setPicking(true)} accessibilityRole="button">
          <Ionicons name="person-add-outline" size={20} color={colors.ocean} />
          <Text style={styles.add}>Add a co-host</Text>
        </TouchableOpacity>
      )}

      <Modal visible={picking} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <Text style={styles.title}>Choose a co-host</Text>
            <TextField label="Search members" value={search} onChangeText={setSearch} autoCorrect={false} autoFocus />
            {results === null && !error ? (
              <ActivityIndicator color={colors.ocean} style={{ marginVertical: spacing.md }} />
            ) : (
              <FlatList
                data={results ?? []}
                keyExtractor={(m) => String(m.id)}
                keyboardShouldPersistTaps="handled"
                style={styles.list}
                ListEmptyComponent={<Text style={styles.empty}>{error ?? 'No members match.'}</Text>}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.row}
                    onPress={() => {
                      onChange(item);
                      close();
                    }}
                  >
                    <Avatar member={item} size={36} />
                    <Text style={styles.name} numberOfLines={1}>
                      {fullName(item)}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            )}
            <Button title="Cancel" variant="secondary" onPress={close} style={{ marginTop: spacing.md }} />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...typography.caption, marginBottom: spacing.xs, color: colors.slate },
  box: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.white,
  },
  add: { fontSize: 16, color: colors.ocean, fontWeight: '600' },
  name: { ...typography.body, flex: 1 },
  remove: { color: colors.danger, fontWeight: '600' },
  avatarPlaceholder: { backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: spacing.lg },
  card: { backgroundColor: colors.white, borderRadius: radii.lg, padding: spacing.md, maxHeight: '80%' },
  title: { ...typography.heading, marginBottom: spacing.sm },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  empty: { ...typography.caption },
});
