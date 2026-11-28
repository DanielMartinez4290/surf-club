import type { StoryGroup, SurfEvent } from '../types';

export type AuthStackParamList = {
  Welcome: undefined;
  Terms: undefined;
  SignIn: undefined;
  Login: undefined;
  Register: { verifiedPhoneNumber?: string; phoneVerificationToken?: string } | undefined;
  PhoneSignIn: undefined;
  VerifyCode: { countryCode: string; phoneNumber: string };
  ForgotPassword: { email?: string } | undefined;
  ResetPassword: { email: string };
  // Guest browsing: no account needed (App Store guideline 5.1.1(v)).
  Outings: undefined;
  EventSignup: { eventId: number };
  About: undefined;
};

export type AppTabParamList = {
  Profile: undefined;
  Events: undefined;
  Messages: undefined;
};

export type RootStackParamList = {
  Tabs: undefined;
  EditProfile: undefined;
  ChangePhone: undefined;
  CreateEvent: undefined;
  EditEvent: { eventId: number };
  EventSignup: { eventId: number };
  UserProfile: { userId: number; firstName: string; image?: string | null };
  AdminEditUser: { userId: number };
  Chat: { userId: number; name: string; image?: string | null };
  GroupChat: { eventId: number; title: string; image?: string | null };
  AdminDashboard: undefined;
  AdminLiveMap: undefined;
  BlockedUsers: undefined;
  Terms: undefined;
  LiveMap: { event: SurfEvent };
  StoryViewer: { groups: StoryGroup[]; startGroupIndex: number };
  StoryComposer: { uri: string; mediaType: 'image' | 'video'; mimeType?: string | null };
};
