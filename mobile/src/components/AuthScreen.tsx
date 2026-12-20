import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase, supabaseConfigured } from '../lib/supabase';

type AuthMode = 'phone' | 'email';

const C = {
  wine: '#2B1019',
  wine2: '#4B1B2A',
  gold: '#C69B54',
  cream: '#F8F2E9',
  paper: '#FFFDF9',
  ink: '#34262A',
  muted: '#8F8179',
  line: '#E8DCCE',
  danger: '#A43131',
};

export default function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [phoneStep, setPhoneStep] = useState<'number' | 'verify'>('number');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [emailMode, setEmailMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const clearMessages = () => { setNotice(''); setError(''); };

  const sendPhoneCode = async () => {
    clearMessages();
    const normalized = phone.trim().replace(/[\s()-]/g, '');
    if (fullName.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
      setError('Enter your phone number with country code, for example +977 98XXXXXXXX.');
      return;
    }
    if (!supabase) {
      setError('App connection is not configured yet. Please contact Jays Biryani.');
      return;
    }
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithOtp({
      phone: normalized,
      options: { channel: 'sms', data: { full_name: fullName.trim() } },
    });
    setBusy(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    setPhone(normalized);
    setPhoneStep('verify');
    setNotice('A verification code has been requested. Enter the code sent by SMS.');
  };

  const verifyPhoneCode = async () => {
    clearMessages();
    const normalized = phone.trim().replace(/[\s()-]/g, '');
    if (!/^\d{6,8}$/.test(otp.trim())) {
      setError('Enter the verification code from your SMS.');
      return;
    }
    if (!supabase) return;
    setBusy(true);
    const { error: authError } = await supabase.auth.verifyOtp({
      phone: normalized,
      token: otp.trim(),
      type: 'sms',
    });
    setBusy(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    setNotice('Phone verified. Opening your Jays Biryani account…');
  };

  const submitEmail = async () => {
    clearMessages();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!supabase) {
      setError('App connection is not configured yet. Please contact Jays Biryani.');
      return;
    }
    if (emailMode !== 'reset' && password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    setBusy(true);
    if (emailMode === 'signup') {
      if (fullName.trim().length < 2) {
        setBusy(false);
        setError('Please enter your name.');
        return;
      }
      const { data, error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: fullName.trim() } },
      });
      setBusy(false);
      if (authError) {
        setError(authError.message);
        return;
      }
      if (!data.session) {
        setNotice('Account created. Check your email for the confirmation link, then return here and sign in.');
      } else {
        setNotice('Account created. Opening your Jays Biryani account…');
      }
      return;
    }
    if (emailMode === 'reset') {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      setBusy(false);
      if (authError) setError(authError.message);
      else setNotice('If an account exists for this email, a password reset link has been sent.');
      return;
    }
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    setBusy(false);
    if (authError) setError(authError.message);
    else setNotice('Signed in. Opening your Jays Biryani account…');
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.logoOuter}>
            <View style={styles.logoInner}><Text style={styles.logoLetter}>J</Text></View>
          </View>
          <Text style={styles.brand}>JAYS BIRYANI</Text>
          <Text style={styles.tagline}>BETTER TASTE TOGETHER</Text>
          <View style={styles.goldRule} />
          <Text style={styles.welcome}>Good food. Good moments.</Text>
          <Text style={styles.intro}>Sign in to order your favourites, save your details and follow your orders.</Text>
          <View style={styles.heroPill}><Text style={styles.heroPillText}>KATHMANDU · NEPAL</Text></View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.panelEyebrow}>WELCOME TO JAYS</Text>
          <Text style={styles.title}>Your table is waiting.</Text>
          <Text style={styles.subtitle}>Choose how you would like to sign in.</Text>

          <View style={styles.tabs}>
            <Pressable onPress={() => { setMode('phone'); clearMessages(); }} style={[styles.tab, mode === 'phone' && styles.tabActive]}>
              <Text style={[styles.tabText, mode === 'phone' && styles.tabTextActive]}>Phone OTP</Text>
            </Pressable>
            <Pressable onPress={() => { setMode('email'); clearMessages(); }} style={[styles.tab, mode === 'email' && styles.tabActive]}>
              <Text style={[styles.tabText, mode === 'email' && styles.tabTextActive]}>Email</Text>
            </Pressable>
          </View>

          {!supabaseConfigured && <View style={styles.warning}><Text style={styles.warningText}>The app is missing its Supabase public connection settings. Sign-in is unavailable until the app build is configured.</Text></View>}

          {mode === 'phone' ? (
            <>
              <Text style={styles.label}>YOUR NAME</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your full name"
                placeholderTextColor={C.muted}
                style={styles.input}
                autoCapitalize="words"
                editable={phoneStep === 'number' && !busy}
              />
              <Text style={styles.label}>MOBILE NUMBER</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+977 98XXXXXXXX"
                placeholderTextColor={C.muted}
                style={styles.input}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                editable={phoneStep === 'number' && !busy}
              />
              {phoneStep === 'verify' && <>
                <Text style={styles.label}>SMS VERIFICATION CODE</Text>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="Enter your code"
                  placeholderTextColor={C.muted}
                  style={styles.input}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  maxLength={8}
                />
              </>}
              <Pressable disabled={busy || !supabaseConfigured} onPress={phoneStep === 'number' ? sendPhoneCode : verifyPhoneCode} style={[styles.primaryButton, (busy || !supabaseConfigured) && styles.disabled]}>
                {busy ? <ActivityIndicator color={C.cream} /> : <Text style={styles.primaryText}>{phoneStep === 'number' ? 'SEND SMS CODE' : 'VERIFY & SIGN IN'}</Text>}
              </Pressable>
              {phoneStep === 'verify' && <Pressable disabled={busy} onPress={sendPhoneCode} style={styles.secondaryAction}><Text style={styles.secondaryText}>Resend code</Text></Pressable>}
              {phoneStep === 'verify' && <Pressable onPress={() => { setPhoneStep('number'); setOtp(''); clearMessages(); }} style={styles.secondaryAction}><Text style={styles.secondaryText}>Change phone number</Text></Pressable>}
              <Text style={styles.helper}>Use your full international number, including +977 for Nepal. SMS delivery depends on the restaurant's Supabase SMS provider configuration.</Text>
            </>
          ) : (
            <>
              {emailMode === 'signup' && <>
                <Text style={styles.label}>YOUR NAME</Text>
                <TextInput value={fullName} onChangeText={setFullName} placeholder="Full name" placeholderTextColor={C.muted} style={styles.input} autoCapitalize="words" editable={!busy} />
              </>}
              <Text style={styles.label}>EMAIL ADDRESS</Text>
              <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={C.muted} style={styles.input} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!busy} />
              {emailMode !== 'reset' && <>
                <Text style={styles.label}>PASSWORD</Text>
                <TextInput value={password} onChangeText={setPassword} placeholder="At least 8 characters" placeholderTextColor={C.muted} style={styles.input} secureTextEntry autoCapitalize="none" autoComplete={emailMode === 'signup' ? 'new-password' : 'password'} editable={!busy} />
              </>}
              <Pressable disabled={busy || !supabaseConfigured} onPress={submitEmail} style={[styles.primaryButton, (busy || !supabaseConfigured) && styles.disabled]}>
                {busy ? <ActivityIndicator color={C.cream} /> : <Text style={styles.primaryText}>{emailMode === 'signup' ? 'CREATE ACCOUNT' : emailMode === 'reset' ? 'SEND RESET LINK' : 'SIGN IN'}</Text>}
              </Pressable>
              {emailMode === 'login' && <Pressable onPress={() => { setEmailMode('reset'); clearMessages(); }} style={styles.secondaryAction}><Text style={styles.secondaryText}>Forgot password?</Text></Pressable>}
              {emailMode === 'reset' ? (
                <Pressable onPress={() => { setEmailMode('login'); clearMessages(); }} style={styles.secondaryAction}><Text style={styles.secondaryText}>Back to sign in</Text></Pressable>
              ) : (
                <Pressable onPress={() => { setEmailMode(emailMode === 'login' ? 'signup' : 'login'); clearMessages(); }} style={styles.secondaryAction}>
                  <Text style={styles.secondaryText}>{emailMode === 'login' ? "New to Jays? Create an account" : 'Already have an account? Sign in'}</Text>
                </Pressable>
              )}
            </>
          )}

          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!notice && <Text accessibilityRole="status" style={styles.notice}>{notice}</Text>}
        </View>
        <Text style={styles.footnote}>By continuing, you agree to use your account for Jays Biryani ordering and updates.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  hero: { backgroundColor: C.wine, alignItems: 'center', paddingTop: 46, paddingBottom: 35, paddingHorizontal: 28, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  logoOuter: { width: 88, height: 88, borderRadius: 44, borderWidth: 1.5, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  logoInner: { width: 72, height: 72, borderRadius: 36, borderWidth: 1, borderColor: 'rgba(198,155,84,.55)', alignItems: 'center', justifyContent: 'center' },
  logoLetter: { color: C.gold, fontSize: 48, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontStyle: 'italic' },
  brand: { color: C.cream, fontSize: 20, fontWeight: '900', letterSpacing: 4 },
  tagline: { color: C.gold, fontSize: 9, fontWeight: '800', letterSpacing: 2.5, marginTop: 7 },
  goldRule: { width: 48, height: 2, backgroundColor: C.gold, marginTop: 22, marginBottom: 17 },
  welcome: { color: C.cream, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  intro: { color: '#E8D9D0', fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 8, maxWidth: 300 },
  heroPill: { borderWidth: 1, borderColor: 'rgba(198,155,84,.6)', borderRadius: 20, paddingVertical: 7, paddingHorizontal: 13, marginTop: 17 },
  heroPillText: { color: C.gold, fontSize: 8, fontWeight: '800', letterSpacing: 1.8 },
  panel: { backgroundColor: C.paper, marginHorizontal: 17, marginTop: -1, borderRadius: 18, padding: 21, borderWidth: 1, borderColor: C.line, elevation: 2 },
  panelEyebrow: { color: '#A17C4B', fontSize: 9, letterSpacing: 2, fontWeight: '900' },
  title: { color: C.ink, fontSize: 25, fontWeight: '900', marginTop: 7 },
  subtitle: { color: C.muted, fontSize: 12, marginTop: 6, marginBottom: 18 },
  tabs: { flexDirection: 'row', backgroundColor: '#F3ECE4', borderRadius: 9, padding: 4, marginBottom: 19 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 7 },
  tabActive: { backgroundColor: C.wine },
  tabText: { color: C.muted, fontSize: 12, fontWeight: '800' },
  tabTextActive: { color: C.cream },
  label: { color: '#806C61', fontSize: 9, fontWeight: '900', letterSpacing: 1.5, marginBottom: 7, marginTop: 4 },
  input: { backgroundColor: '#FFFEFC', borderWidth: 1, borderColor: C.line, borderRadius: 9, paddingHorizontal: 14, paddingVertical: 14, color: C.ink, fontSize: 14, marginBottom: 14 },
  primaryButton: { backgroundColor: C.wine, borderRadius: 9, paddingVertical: 16, alignItems: 'center', marginTop: 3 },
  primaryText: { color: C.cream, fontSize: 11, fontWeight: '900', letterSpacing: 1.3 },
  disabled: { opacity: 0.5 },
  secondaryAction: { alignItems: 'center', paddingVertical: 12 },
  secondaryText: { color: C.wine2, fontSize: 11, fontWeight: '800' },
  helper: { color: C.muted, fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 8 },
  error: { color: C.danger, backgroundColor: '#FBEDEC', borderRadius: 7, padding: 10, fontSize: 11, lineHeight: 16, marginTop: 10 },
  notice: { color: '#386B4A', backgroundColor: '#EDF6EF', borderRadius: 7, padding: 10, fontSize: 11, lineHeight: 16, marginTop: 10 },
  warning: { backgroundColor: '#FFF4DF', borderRadius: 8, padding: 11, marginBottom: 13 },
  warningText: { color: '#805A20', fontSize: 10, lineHeight: 15 },
  footnote: { color: C.muted, fontSize: 9, textAlign: 'center', lineHeight: 15, marginHorizontal: 28, marginTop: 17 },
});
