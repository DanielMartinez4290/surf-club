import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { OtpCodeInput } from '../../components/OtpCodeInput';
import { TextField } from '../../components/TextField';
import { apiForgotPassword, apiResetPassword } from '../../api/auth';
import { toApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { colors, spacing, typography } from '../../theme';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

const MIN_PASSWORD_LENGTH = 6; // matches the server's rule

export const ResetPasswordScreen = ({ route }: Props) => {
  const { email } = route.params;
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleReset = async () => {
    if (code.length !== 6) {
      Alert.alert('Enter the code', 'Type the 6-digit code from the email.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      Alert.alert('Password too short', `Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      Alert.alert("Passwords don't match", 'Type the same new password in both fields.');
      return;
    }
    setLoading(true);
    try {
      const { access_token, user } = await apiResetPassword(email, code, password);
      // Signing in swaps to the app's main screens, so there's nothing to navigate to here.
      await signIn(access_token, user);
    } catch (error) {
      Alert.alert('Could not reset password', toApiError(error).message);
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await apiForgotPassword(email);
      setCode('');
      Alert.alert('Code sent', `We sent a new code to ${email}.`);
    } catch (error) {
      Alert.alert('Could not send code', toApiError(error).message);
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <BackButton />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Check your email</Text>
          <Text style={styles.subtext}>
            If {email} has an account, we sent it a 6-digit code. It expires in 15 minutes.
          </Text>
          <OtpCodeInput value={code} onChange={setCode} />
          <View style={styles.gap} />
          <TextField
            label="New password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            value={password}
            onChangeText={setPassword}
          />
          <TextField
            label="Confirm new password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            value={confirm}
            onChangeText={setConfirm}
          />
          <Button title="Reset Password" onPress={handleReset} loading={loading} style={styles.spaced} />
          <Pressable onPress={handleResend} disabled={resending} style={styles.resend} hitSlop={8}>
            <Text style={styles.resendText}>{resending ? 'Sending…' : "Didn't get it? Send a new code"}</Text>
          </Pressable>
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
  gap: { height: spacing.lg },
  spaced: { marginTop: spacing.sm },
  resend: { alignSelf: 'center', marginTop: spacing.lg },
  resendText: { color: colors.ocean, fontSize: 15, fontWeight: '700' },
});
