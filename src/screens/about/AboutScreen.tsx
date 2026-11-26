import React from 'react';
import { Linking, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton } from '../../components/BackButton';
import { colors, layout, spacing, typography } from '../../theme';

const SUPPORT_EMAIL = 'support@wakesurfclub.net';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'What is Wakesurf Club?',
    body:
      'A community of wakesurfers around Austin. Boat owners post outings with open spots, and riders join them. You get more time on the water and get to know the people you ride with.',
  },
  {
    title: 'How outings work',
    body:
      '•  Browse upcoming outings to see the lake, time, price and how many spots are left.\n' +
      "•  Tap I'm Going to save your spot. You need a free account for this so the host knows who is coming.\n" +
      "•  Each outing has a group chat for meeting spots and plans, and a live map on the day so you can see who's on the way.\n" +
      '•  Plans change? Cancel your spot from the outing page so someone else can take it.',
  },
  {
    title: 'What to bring',
    body:
      '•  Sunscreen, water and a towel\n' +
      '•  A life jacket that fits you, if you have one\n' +
      '•  Your own board, if you prefer it to the one on the boat\n' +
      '•  Cash or a payment app if the host splits gas',
  },
  {
    title: 'Safety',
    body:
      'Outings are organized by members, not by Wakesurf Club. Listen to the driver, wear a life jacket, and never surf near the swim platform while the engine is running.',
  },
];

export const AboutScreen = () => (
  <SafeAreaView style={styles.container}>
    <BackButton />
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>About the club</Text>
      {SECTIONS.map((section) => (
        <React.Fragment key={section.title}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <Text style={styles.body}>{section.body}</Text>
        </React.Fragment>
      ))}
      <Text style={styles.sectionTitle}>Contact</Text>
      <Text style={styles.body}>
        Questions or ideas? Email{' '}
        <Text style={styles.link} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
          {SUPPORT_EMAIL}
        </Text>
        .
      </Text>
    </ScrollView>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sand },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    padding: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  heading: { ...typography.title },
  sectionTitle: { ...typography.heading, fontSize: 17, marginTop: spacing.lg, marginBottom: spacing.xs },
  body: { ...typography.body, color: colors.slate, lineHeight: 22 },
  link: { color: colors.ocean, fontWeight: '700', textDecorationLine: 'underline' },
});
