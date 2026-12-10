import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackButton } from '../../components/BackButton';
import { OtpCodeInput } from '../../components/OtpCodeInput';
import { PhotoBackdrop } from '../../components/PhotoBackdrop';
import { PillButton } from '../../components/PillButton';
import { apiPhoneLogin } from '../../api/auth';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, radii, spacing } from '../../theme';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'VerifyCode'>;

// Shows a 10-digit US number as (512) 555-0100.
const formatPhone = (digits: string) =>
  digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : digits;

export const VerifyCodeScreen = ({ navigation, route }: Props) => {
  const { countryCode, phoneNumber } = route.params;
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    if (code.length !== 6) return;
    setLoading(true);
    try {
      const result = await apiPhoneLogin(countryCode, phoneNumber, code);

      if ('access_token' in result) {
        await signIn(result.access_token, result.user);
        return;
      }

      if (result.verification_status === 'Verified') {
        // Phone confirmed but no account exists yet — finish signup with it pre-filled.
        navigation.replace('Register', {
          verifiedPhoneNumber: phoneNumber,
          phoneVerificationToken: result.phone_verification_token,
        });
        return;
      }

      Alert.alert('Invalid code', 'That code did not match. Please try again.');
    } catch (error) {
      Alert.alert('Verification failed', toApiError(error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhotoBackdrop source={require('../../../assets/phone-confirm.png')}>
      <SafeAreaView style={styles.safe}>
        <BackButton color={colors.white} />

        {/* The form rides up above the keyboard; its dark panel keeps it readable over the photo. */}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.bottom}>
          <View style={styles.panel}>
            <Text style={styles.heading}>Enter the code</Text>
            <Text style={styles.subtext}>
              Sent to {countryCode} {formatPhone(phoneNumber)}
            </Text>
            <OtpCodeInput value={code} onChange={setCode} />
            <PillButton
              title="Verify"
              icon="checkmark-circle-outline"
              onPress={handleVerify}
              loading={loading}
              disabled={code.length !== 6}
              style={styles.spaced}
            />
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
  spaced: { marginTop: spacing.lg },
});
