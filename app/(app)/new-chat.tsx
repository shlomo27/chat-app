import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/lib/auth';
import { findProfileByContact, getOrCreateDirectConversation } from '@/lib/chat';
import { colors, radius, spacing } from '@/lib/theme';

export default function NewChatScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    if (!user) return;
    setError(null);
    setLoading(true);
    try {
      const profile = await findProfileByContact(query);
      if (!profile) {
        setError('User not found');
        return;
      }
      if (profile.id === user.id) {
        setError("Can't chat with yourself");
        return;
      }
      const convId = await getOrCreateDirectConversation(user.id, profile.id);
      router.replace(`/(app)/chat/${convId}`);
    } catch (e: any) {
      setError(e.message ?? 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title: t('chats.newChat') }} />
      <View style={styles.container}>
        <TextInput
          style={styles.input}
          placeholder={t('chats.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          value={query}
          onChangeText={setQuery}
        />
        <Pressable
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
          onPress={handleStart}
          disabled={loading || query.trim().length === 0}
        >
          {loading ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <Text style={styles.buttonText}>{t('auth.submit')}</Text>
          )}
        </Pressable>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  buttonText: { color: colors.primaryText, fontWeight: '700', fontSize: 16 },
  error: { color: colors.danger, marginTop: spacing.md, textAlign: 'center' },
});
