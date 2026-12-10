module.exports = {
  expo: {
    name: 'Wakesurf Club',
    slug: 'surf-club-atx',
    version: '1.4.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    scheme: 'wakesurfclub',
    plugins: [
      [
        'expo-splash-screen',
        {
          // Square branded photo, shown near full width on a navy that matches the logo.
          image: './assets/splash.png',
          imageWidth: 320,
          resizeMode: 'contain',
          backgroundColor: '#0F2C38',
        },
      ],
      'expo-secure-store',
      'expo-font',
      [
        'expo-notifications',
        {
          // Android draws the status-bar notification icon as a white silhouette, so it needs the
          // monochrome (transparent background) icon; the full-colour icon would show as a white square.
          icon: './assets/android-icon-monochrome.png',
          color: '#0F2C38',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission: 'Wakesurf Club uses your photos for your profile picture, outing photos, and photos you share in group chats.',
        },
      ],
      [
        'expo-media-library',
        {
          // Reading the library is expo-image-picker's job (its message is above); this module
          // only saves group chat photos and videos when a member taps Save to Photos.
          photosPermission: false,
          savePhotosPermission: 'Wakesurf Club saves photos and videos from group chats to your library when you tap Save to Photos.',
          granularPermissions: ['photo', 'video'],
        },
      ],
      [
        'expo-location',
        {
          // Only "While Using" is ever requested. Live "on my way" sharing is started by the member
          // in the app and keeps running while they drive (iOS shows the blue location indicator).
          locationWhenInUsePermission:
            'Wakesurf Club uses your location to show outings near you and, when you turn on "On my way", to show members of that outing and club admins where you are.',
          locationAlwaysAndWhenInUsePermission:
            'Wakesurf Club uses your location to show outings near you and, when you turn on "On my way", to show members of that outing and club admins where you are.',
          isIosBackgroundLocationEnabled: true,
          // Android: "On my way" keeps sending location through a foreground service (with its
          // persistent notification), started while the app is open. That needs only the
          // while-in-use permission, so we don't request ACCESS_BACKGROUND_LOCATION, which
          // Google Play only allows after a separate review.
          isAndroidBackgroundLocationEnabled: false,
          isAndroidForegroundServiceEnabled: true,
          androidForegroundServiceIcon: './assets/android-icon-monochrome.png',
        },
      ],
      [
        '@stripe/stripe-react-native',
        {
          // Apple Pay in the card payment sheet. Must match the Merchant ID in the Apple
          // Developer account, which is linked to Stripe with Stripe's Apple Pay certificate.
          merchantIdentifier: 'merchant.com.surfclub.app',
          enableGooglePay: false,
        },
      ],
    ],
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.surfclub.app',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        NSPhotoLibraryUsageDescription:
          'Wakesurf Club uses your photos for your profile picture, outing photos, and photos you share in group chats.',
        // Hide expo-dev-menu's floating "Tools" gear in dev builds by default (Cmd+D / shake still
        // open the menu). Release builds don't include the dev menu at all.
        EXDevMenuShowFloatingActionButton: false,
      },
    },
    android: {
      package: 'com.surfclub.app',
      // Added by native libraries but not used by the app: drawing over other apps, and writing to
      // shared storage (photos are picked through the system picker). Keep CAMERA and RECORD_AUDIO:
      // stories can record video with sound.
      blockedPermissions: [
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
      // Firebase config for push notifications (FCM). Locally: ./google-services.json (gitignored).
      // On EAS: a file env var named GOOGLE_SERVICES_JSON.
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
      config: {
        // react-native-maps uses Google Maps on Android, which needs an API key (EAS env var).
        googleMaps: {
          apiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
        },
      },
      adaptiveIcon: {
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
        backgroundColor: '#F6F1E7',
      },
    },
    web: {
      favicon: './assets/favicon.png',
    },
    extra: {
      eas: {
        projectId: 'b3cbaa7c-2d12-4ca2-9425-b74c78f42fc7',
      },
    },
  },
};
