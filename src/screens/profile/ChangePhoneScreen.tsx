import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { OtpCodeInput } from '../../components/OtpCodeInput';
import { TextField } from '../../components/TextField';
import { apiRemovePhone, apiSendPhoneCode, apiVerifyPhone } from '../../api/user';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatPhone, phoneDigits } from '../../utils/phone';
import { colors, spacing, typography } from '../../theme';
import type { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePhone'>;

// Add, change or remove the phone number on your account. The number is only saved once the
// texted code checks out, so phone sign-in can trust it.
export const ChangePhoneScreen = ({ navigation }: Props) => {
  const { user, refreshUser } = useAuth();
  const current = user?.phone_number ?? null;
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null); // 10 digits once a code is sent
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const sendCode = async () => {
    const digits = phoneDigits(phone);
    if (digits.length !== 10) {
      Alert.alert('Enter a valid phone number', 'Use a 10-digit US mobile number.');
      return;
    }
    if (current && phoneDigits(current) === digits) {
      Alert.alert('Already on your account', 'That number is already your phone number.');
      return;
    }
    setLoading(true);
    try {
      await apiSendPhoneCode(digits);
      setCode('');
      setSentTo(digits);
    } catch (error) {
      Alert.alert('Could not send code', toApiError(error).message);
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    if (!sentTo || code.length !== 6) return;
    setLoading(true);
    try {
      await apiVerifyPhone(sentTo, code);
      await refreshUser();
      navigation.goBack();
    } catch (error) {
      Alert.alert('Could not verify', toApiError(error).message);
      setLoading(false);
    }
  };

  const remove = () => {
    Alert.alert('Remove phone number?', "You won't be able to sign in with a text code until you add one again.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRemovePhone();
            await refreshUser();
            navigation.goBack();
          } catch (error) {
            Alert.alert('Could not remove number', toApiError(error).message);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <BackButton />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>{current ? 'Change phone number' : 'Add a phone number'}</Text>
          <Text style={styles.subtext}>
            {current
              ? `Your number is ${formatPhone(current)}. `
              : ''}
            With a phone number on your account you can sign in with a texted code.
          </Text>

          {sentTo ? (
            <>
              <Text style={styles.sentTo}>Enter the code we texted to {formatPhone(sentTo)}.</Text>
              <OtpCodeInput value={code} onChange={setCode} />
              <Button title="Verify" onPress={verify} loading={loading} style={styles.spaced} />
              <Pressable onPress={() => setSentTo(null)} style={styles.link} hitSlop={8}>
                <Text style={styles.linkText}>Use a different number</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.row}>
                <View style={styles.prefix}>
                  <Text style={styles.prefixText}>+1</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    label={current ? 'New phone number' : 'Phone number'}
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                    autoComplete="tel"
                    value={phone}
                    onChangeText={setPhone}
                    maxLength={14}
                  />
                </View>
              </View>
              <Button title="Send Code" onPress={sendCode} loading={loading} />
              {current && (
                <Pressable onPress={remove} style={styles.link} hitSlop={8} accessibilityRole="button">
                  <Text style={[styles.linkText, styles.removeText]}>Remove phone number</Text>
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  content: { padding: spacing.lg, paddingTop: spacing.md },
  heading: { ...typography.title },
  subtext: { ...typography.body, color: colors.slate, marginBottom: spacing.lg },
  sentTo: { ...typography.body, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  prefix: {
    height: 50,
    marginTop: 20,
    marginRight: spacing.sm,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  prefixText: { fontSize: 16, color: colors.ink },
  spaced: { marginTop: spacing.md },
  link: { alignSelf: 'center', marginTop: spacing.lg },
  linkText: { color: colors.ocean, fontSize: 15, fontWeight: '700' },
  removeText: { color: colors.danger },
});
