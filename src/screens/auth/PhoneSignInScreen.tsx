import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackButton } from '../../components/BackButton';
import { PhotoBackdrop } from '../../components/PhotoBackdrop';
import { PillButton } from '../../components/PillButton';
import { apiPhoneCheck } from '../../api/auth';
import { toApiError } from '../../api/client';
import { colors, radii, spacing } from '../../theme';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'PhoneSignIn'>;

// US numbers only for now, matching the backend's Twilio Verify restriction.
const COUNTRY_CODE = '+1';

export const PhoneSignInScreen = ({ navigation }: Props) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendCode = async () => {
    const digits = phoneNumber.replace(/[^0-9]/g, '');
    if (digits.length !== 10) {
      Alert.alert('Enter a valid phone number', 'Use a 10-digit US phone number.');
      return;
    }
    setLoading(true);
    try {
      await apiPhoneCheck(COUNTRY_CODE, digits);
      navigation.navigate('VerifyCode', { countryCode: COUNTRY_CODE, phoneNumber: digits });
    } catch (error) {
      Alert.alert('Could not send code', toApiError(error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhotoBackdrop source={require('../../../assets/phone-signin.png')}>
      <SafeAreaView style={styles.safe}>
        <BackButton color={colors.white} />

        {/* The form rides up above the keyboard; its dark panel keeps it readable over the photo. */}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.bottom}>
          <View style={styles.panel}>
            <Text style={styles.heading}>Sign in with your phone</Text>
            <Text style={styles.subtext}>We'll text you a 6-digit code.</Text>

            <View style={styles.phoneField}>
              <Text style={styles.prefix}>{COUNTRY_CODE}</Text>
              <View style={styles.divider} />
              <TextInput
                style={styles.input}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                placeholder="Phone number"
                placeholderTextColor={colors.slate}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                maxLength={14}
                accessibilityLabel="Phone number"
              />
            </View>

            <PillButton title="Send Code" icon="chatbubble-ellipses-outline" onPress={handleSendCode} loading={loading} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PhotoBackdrop>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  bottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  panel: { backgroundColor: 'rgba(6,30,36,0.45)', borderRadius: radii.lg, padding: spacing.md },
  heading: { color: colors.white, fontSize: 28, fontWeight: '800', marginBottom: spacing.xs },
  subtext: { color: 'rgba(255,255,255,0.88)', fontSize: 16, marginBottom: spacing.lg },
  phoneField: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  prefix: { fontSize: 18, fontWeight: '600', color: colors.ink },
  divider: { width: 1, height: 26, backgroundColor: colors.border, marginHorizontal: spacing.md },
  input: { flex: 1, height: '100%', fontSize: 18, color: colors.ink },
});
