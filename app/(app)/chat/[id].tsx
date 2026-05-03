import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/lib/auth';
import {
  getConversationOther,
  listMessages,
  sendMessage,
  type Message,
  type Profile,
} from '@/lib/chat';
import { supabase } from '@/lib/supabase';
import { colors, radius, spacing } from '@/lib/theme';

export default function ChatScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [other, setOther] = useState<Profile | null>(null);
  const [text, setText] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const conversationId = id as string;

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  useEffect(() => {
    if (!user || !conversationId) return;

    (async () => {
      try {
        const [msgs, otherProfile] = await Promise.all([
          listMessages(conversationId),
          getConversationOther(conversationId, user.id),
        ]);
        setMessages(msgs);
        setOther(otherProfile);
      } finally {
        setLoading(false);
      }
    })();

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          setMessages((prev) => {
            const next = payload.new as Message;
            if (prev.some((m) => m.id === next.id)) return prev;
            return [...prev, next];
          });
          scrollToEnd();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, conversationId, scrollToEnd]);

  const handleSend = async () => {
    const content = text.trim();
    if (!content || !user || sending) return;
    setSending(true);
    try {
      const sent = await sendMessage(conversationId, user.id, content, anonymous);
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setText('');
      scrollToEnd();
    } finally {
      setSending(false);
    }
  };

  const headerTitle = other?.display_name ?? other?.email ?? other?.phone ?? '—';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title: headerTitle }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={scrollToEnd}
            renderItem={({ item }) => {
              const mine = item.sender_id === user?.id;
              return (
                <View
                  style={[
                    styles.bubbleRow,
                    { justifyContent: mine ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMine : styles.bubbleTheirs,
                    ]}
                  >
                    {!mine && item.is_anonymous && (
                      <Text style={styles.anonTag}>{t('chats.anonymous')}</Text>
                    )}
                    <Text style={mine ? styles.bubbleTextMine : styles.bubbleText}>
                      {item.content}
                    </Text>
                    {mine && item.is_anonymous && (
                      <Text style={styles.anonTagMine}>{t('chats.anonymous')}</Text>
                    )}
                  </View>
                </View>
              );
            }}
          />
        )}

        <View style={styles.inputBar}>
          <View style={styles.anonRow}>
            <Switch
              value={anonymous}
              onValueChange={setAnonymous}
              trackColor={{ false: colors.surfaceAlt, true: colors.primary }}
            />
            <Text style={styles.anonLabel}>{t('chat.anonymousMode')}</Text>
          </View>
          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              placeholder={t('chat.messagePlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={text}
              onChangeText={setText}
              multiline
            />
            <Pressable
              style={({ pressed }) => [
                styles.sendBtn,
                (pressed || sending) && { opacity: 0.7 },
              ]}
              onPress={handleSend}
              disabled={sending || text.trim().length === 0}
            >
              <Text style={styles.sendText}>{t('chat.send')}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: spacing.md, gap: spacing.xs },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  bubbleMine: { backgroundColor: colors.bubbleMine, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.bubbleTheirs, borderBottomLeftRadius: 4 },
  bubbleText: { color: colors.text, fontSize: 16 },
  bubbleTextMine: { color: colors.primaryText, fontSize: 16 },
  anonTag: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  anonTagMine: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'right',
  },
  inputBar: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  anonRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  anonLabel: { color: colors.textMuted, fontSize: 13 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    flex: 1,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
    maxHeight: 120,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
  },
  sendText: { color: colors.primaryText, fontWeight: '700' },
});
