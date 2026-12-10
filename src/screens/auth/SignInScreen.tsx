import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackButton } from '../../components/BackButton';
import { PhotoBackdrop } from '../../components/PhotoBackdrop';
import { PillButton } from '../../components/PillButton';
import { colors, spacing } from '../../theme';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export const SignInScreen = ({ navigation }: Props) => (
  <PhotoBackdrop source={require('../../../assets/login-bg.png')}>
    <SafeAreaView style={styles.safe}>
      <BackButton color={colors.white} />

      <View style={styles.bottom}>
        <Text style={styles.heading}>Sign In</Text>
        <Text style={styles.subtext}>Choose how you'd like to sign in.</Text>

        <PillButton title="Sign in with Phone" icon="person" onPress={() => navigation.navigate('PhoneSignIn')} />
        <PillButton
          title="Sign in with Email"
          variant="outline"
          icon="mail-outline"
          onPress={() => navigation.navigate('Login')}
          style={styles.spaced}
        />
      </View>
    </SafeAreaView>
  </PhotoBackdrop>
);

const styles = StyleSheet.create({
  safe: { flex: 1 },
  bottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl - 24 },
  heading: { color: colors.white, fontSize: 34, fontWeight: '800', marginBottom: spacing.xs },
  subtext: { color: 'rgba(255,255,255,0.88)', fontSize: 16, marginBottom: spacing.lg },
  spaced: { marginTop: spacing.md },
});
