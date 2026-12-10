/** A way to pay for an outing: card (Stripe, with Apple Pay), Venmo or Zelle. */
export type PaymentMethod = 'card' | 'venmo' | 'zelle';

export type OwnerOrRider = 'Boat Owner' | 'Boat Rider' | 'Owner & Rider';

export interface UserImages {
  image_1: string | null;
  image_2: string | null;
  image_3: string | null;
  image_4: string | null;
  image_5: string | null;
  image_6: string | null;
}

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  bio: string | null;
  gender: string | null;
  birthday: string | null;
  owner_or_rider: OwnerOrRider | null;
  is_admin: boolean;
  status: 'approved' | 'pending' | 'denied';
  /** When they last used the app (signed in, or opened it while signed in). Only sent for yourself and to admins. */
  last_login_at?: string | null;
  images: UserImages;
}

export type PublicUser = Pick<User, 'id' | 'first_name' | 'bio' | 'owner_or_rider' | 'images'> & {
  age: number | null;
  blocked_by_me?: boolean;
  // Only sent when the viewer is an admin.
  admin_details?: {
    first_name: string;
    last_name: string;
    email: string;
    phone_number: string | null;
    /** When they last used the app; null if not since this started being recorded. */
    last_login_at?: string | null;
  };
};

export type ReportContentType = 'user' | 'event' | 'direct_message' | 'group_message' | 'story';

export interface Report {
  id: number;
  content_type: ReportContentType;
  content_id: number;
  reason: string;
  details: string | null;
  content_snapshot: string | null;
  status: 'open' | 'resolved';
  created_at: string;
  reporter: Pick<User, 'id' | 'first_name' | 'last_name' | 'images'> | null;
  reported_user: Pick<User, 'id' | 'first_name' | 'last_name' | 'images'> | null;
}

export interface SurfEvent {
  id: number;
  user_id: number;
  title: string;
  description: string;
  event_type: string;
  location: string;
  /** Street address used only to place the outing on the map; not shown on the outing itself. */
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  picture_url: string | null;
  start_time: string;
  end_time: string | null;
  /** Surfer spots, price and how many are taken. */
  number_of_spots: number;
  price: number;
  spots_taken: number;
  /** Spectators ride along without surfing. 0 spots means the outing is for surfers only. */
  spectator_spots: number;
  spectator_price: number;
  spectator_spots_taken: number;
  /** Ways members may pay for this outing; null or missing means every way the club takes. */
  payment_methods?: PaymentMethod[] | null;
  organizer?: Pick<User, 'id' | 'first_name' | 'last_name' | 'images'>;
  /** Optional second host, with the same say over the outing as the organizer. */
  co_host_id: number | null;
  co_host?: MemberSummary | null;
}

/** A push that didn't reach someone (admin dashboard). */
export interface PushFailure {
  id: number;
  /** Null if their account has since been deleted. */
  user: Pick<User, 'id' | 'first_name' | 'last_name'> | null;
  title: string;
  body: string;
  /** Expo's error code (e.g. DeviceNotRegistered), or RequestFailed if Expo couldn't be reached. */
  error: string;
  details: string | null;
  created_at: string;
}

/** The name-and-photos view of another member (never email or phone). */
export type MemberSummary = Pick<User, 'id' | 'first_name' | 'last_name' | 'images'>;

export type SignupRole = 'surfer' | 'spectator';

export interface EventSignup {
  id: number;
  event_id: number;
  user_id: number;
  role: SignupRole;
  created_at: string;
  /** Whether this member has paid for their spot (paid outings only). */
  paid?: boolean;
  /** How they paid: stripe (card or Apple Pay), venmo, zelle or other (e.g. cash). Only for yourself, the hosts and admins. */
  paid_via?: 'stripe' | 'venmo' | 'zelle' | 'other' | null;
  /** When they said they sent a Venmo payment (not yet confirmed). Only for yourself, the hosts and admins. */
  venmo_sent_at?: string | null;
  /** When they said they sent a Zelle payment (not yet confirmed). Only for yourself, the hosts and admins. */
  zelle_sent_at?: string | null;
  user?: Pick<User, 'id' | 'first_name' | 'last_name' | 'images'>;
}

export interface DirectMessage {
  id: number;
  user_id_from: number;
  user_id_to: number;
  message: string;
  read: boolean;
  created_at: string;
}

export interface GroupMessage {
  id: number;
  event_id: number;
  user_id_from: number;
  /** Shown text. For a photo with no caption this is "📷 Photo" (for older app builds); use caption. */
  message: string;
  /** What the sender wrote: empty for a photo with no caption. */
  caption?: string;
  image_url?: string | null;
  /** Video of up to 30 seconds, with its length in seconds. */
  video_url?: string | null;
  video_duration?: number | null;
  /** A still from the video, shown before it's played. */
  video_thumbnail_url?: string | null;
  created_at: string;
  user_from?: Pick<User, 'id' | 'first_name' | 'images'>;
}

export interface AppSetting {
  key: string;
  value: string;
  description: string | null;
}

export type StoryAuthor = Pick<User, 'id' | 'first_name' | 'last_name' | 'images'>;

export interface StoryViewer {
  user: StoryAuthor;
  viewed_at: string;
}

export interface Story {
  id: number;
  media_url: string;
  media_type: 'image' | 'video';
  caption: string | null;
  created_at: string;
  viewed: boolean;
  /** Only present on your own stories. */
  viewers?: StoryViewer[];
}

export interface StoryGroup {
  user: StoryAuthor;
  is_mine: boolean;
  has_unseen: boolean;
  stories: Story[];
}
