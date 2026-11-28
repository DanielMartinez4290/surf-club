import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { apiForgotPassword } from '../../api/auth';
import { toApiError } from '../../api/client';
import { colors, spacing, typography } from '../../theme';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen = ({ navigation, route }: Props) => {
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [loading, setLoading] = useState(false);

  const handleSendCode = async () => {
    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      Alert.alert('Enter your email', 'Use the email address you signed up with.');
      return;
    }
    setLoading(true);
    try {
      await apiForgotPassword(trimmed);
      navigation.navigate('ResetPassword', { email: trimmed });
    } catch (error) {
      Alert.alert('Could not send code', toApiError(error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <BackButton />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Reset your password</Text>
          <Text style={styles.subtext}>Enter the email on your account and we'll send you a 6-digit code.</Text>
          <TextField
            label="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={handleSendCode}
            returnKeyType="send"
          />
          <Button title="Send Code" onPress={handleSendCode} loading={loading} style={styles.spaced} />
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
  spaced: { marginTop: spacing.sm },
});
