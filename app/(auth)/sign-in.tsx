import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { colors, radius, spacing } from '@/lib/theme';

type Mode = 'email' | 'phone';
type Stage = 'enter' | 'otp';

export default function SignIn() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('email');
  const [stage, setStage] = useState<Stage>('enter');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const reset = () => {
    setError(null);
    setInfo(null);
  };

  const handleEmailSignIn = async () => {
    reset();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) setError(error.message);
  };

  const handlePhoneRequestOtp = async () => {
    reset();
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setStage('otp');
  };

  const handlePhoneVerifyOtp = async () => {
    reset();
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      phone: phone.trim(),
      token: otp.trim(),
      type: 'sms',
    });
    setLoading(false);
    if (error) setError(error.message);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t('auth.welcome')}</Text>
          <Text style={styles.subtitle}>{t('app.tagline')}</Text>
        </View>

        {!isSupabaseConfigured && (
          <View style={styles.warning}>
            <Text style={styles.warningTitle}>Supabase not configured</Text>
            <Text style={styles.warningText}>
              Create a project at supabase.com, run supabase/schema.sql, then copy
              .env.example to .env and fill in EXPO_PUBLIC_SUPABASE_URL and
              EXPO_PUBLIC_SUPABASE_ANON_KEY. Restart the dev server after editing .env.
            </Text>
          </View>
        )}

        <View style={styles.tabs}>
          <Pressable
            onPress={() => {
              setMode('email');
              setStage('enter');
              reset();
            }}
            style={[styles.tab, mode === 'email' && styles.tabActive]}
          >
            <Text style={[styles.tabText, mode === 'email' && styles.tabTextActive]}>
              {t('auth.useEmail')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setMode('phone');
              setStage('enter');
              reset();
            }}
            style={[styles.tab, mode === 'phone' && styles.tabActive]}
          >
            <Text style={[styles.tabText, mode === 'phone' && styles.tabTextActive]}>
              {t('auth.usePhone')}
            </Text>
          </Pressable>
        </View>

        {mode === 'email' ? (
          <>
            <TextInput
              style={styles.input}
              placeholder={t('auth.email')}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder={t('auth.password')}
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            <PrimaryButton
              label={t('auth.signIn')}
              onPress={handleEmailSignIn}
              loading={loading}
            />
          </>
        ) : stage === 'enter' ? (
          <>
            <TextInput
              style={styles.input}
              placeholder="+972501234567"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            <PrimaryButton
              label={t('auth.sendCode')}
              onPress={handlePhoneRequestOtp}
              loading={loading}
            />
          </>
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder={t('auth.verificationCode')}
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
            />
            <PrimaryButton
              label={t('auth.verifyCode')}
              onPress={handlePhoneVerifyOtp}
              loading={loading}
            />
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}
        {info && <Text style={styles.info}>{info}</Text>}

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('auth.noAccount')} </Text>
          <Link href="/(auth)/sign-up" style={styles.link}>
            {t('auth.signUp')}
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PrimaryButton({
  label,
  onPress,
  loading,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color={colors.primaryText} />
      ) : (
        <Text style={styles.buttonText}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  header: { marginBottom: spacing.xl },
  title: { color: colors.text, fontSize: 32, fontWeight: '700', marginBottom: spacing.xs },
  subtitle: { color: colors.textMuted, fontSize: 16 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.xs,
    marginBottom: spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  tabActive: { backgroundColor: colors.surfaceAlt },
  tabText: { color: colors.textMuted, fontWeight: '600' },
  tabTextActive: { color: colors.text },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  buttonText: { color: colors.primaryText, fontWeight: '700', fontSize: 16 },
  error: { color: colors.danger, marginTop: spacing.md, textAlign: 'center' },
  info: { color: colors.success, marginTop: spacing.md, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  footerText: { color: colors.textMuted },
  link: { color: colors.primary, fontWeight: '600' },
  warning: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  warningTitle: { color: colors.danger, fontWeight: '700', marginBottom: spacing.xs },
  warningText: { color: colors.text, fontSize: 13, lineHeight: 18 },
});
