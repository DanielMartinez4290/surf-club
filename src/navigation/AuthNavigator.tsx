import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { SignInScreen } from '../screens/auth/SignInScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { PhoneSignInScreen } from '../screens/auth/PhoneSignInScreen';
import { VerifyCodeScreen } from '../screens/auth/VerifyCodeScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { TermsScreen } from '../screens/legal/TermsScreen';
import { EventsScreen } from '../screens/events/EventsScreen';
import { EventSignupScreen } from '../screens/events/EventSignupScreen';
import { AboutScreen } from '../screens/about/AboutScreen';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export const AuthNavigator = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Welcome" component={WelcomeScreen} />
    <Stack.Screen name="SignIn" component={SignInScreen} />
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="Register" component={RegisterScreen} />
    <Stack.Screen name="PhoneSignIn" component={PhoneSignInScreen} />
    <Stack.Screen name="VerifyCode" component={VerifyCodeScreen} />
    <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
    <Stack.Screen name="Terms" component={TermsScreen} />
    {/* Guest browsing: these screens check useAuth().user and hide anything account-based. */}
    <Stack.Screen name="Outings" component={EventsScreen} />
    <Stack.Screen
      name="EventSignup"
      component={EventSignupScreen}
      options={{ headerShown: true, title: '', headerBackButtonDisplayMode: 'minimal' }}
    />
    <Stack.Screen name="About" component={AboutScreen} />
  </Stack.Navigator>
);
