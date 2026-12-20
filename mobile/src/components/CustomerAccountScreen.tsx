import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

type Address = {
  id: string; label: string; recipient_name: string; phone: string;
  address_line: string; area: string | null; landmark: string | null;
  delivery_instructions: string | null; is_default: boolean;
};
const C = { wine: '#2B1019', gold: '#C69B54', cream: '#F8F2E9', paper: '#FFFDF9', ink: '#34262A', muted: '#8F8179', line: '#E8DCCE', red: '#A43131' };

export default function CustomerAccountScreen({ session }: { session: Session }) {
  const [name, setName] = useState(String(session.user.user_metadata?.full_name || ''));
  const [phone, setPhone] = useState(session.user.phone || '');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState('Home');
  const [recipient, setRecipient] = useState('');
  const [addressPhone, setAddressPhone] = useState(session.user.phone || '');
  const [line, setLine] = useState('');
  const [area, setArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [instructions, setInstructions] = useState('');

  const load = async () => {
    if (!supabase) return;
    setBusy(true);
    const [profile, saved] = await Promise.all([
      supabase.from('customer_profiles').select('full_name, phone').eq('user_id', session.user.id).maybeSingle(),
      supabase.from('customer_addresses').select('*').eq('user_id', session.user.id).order('is_default', { ascending: false }).order('created_at', { ascending: false }),
    ]);
    if (profile.data) {
      setName(profile.data.full_name || String(session.user.user_metadata?.full_name || ''));
      setPhone(profile.data.phone || session.user.phone || '');
    }
    if (saved.error) Alert.alert('Addresses unavailable', saved.error.message);
    else setAddresses((saved.data || []) as Address[]);
    setBusy(false);
  };

  useEffect(() => { void load(); }, [session.user.id]);

  const saveProfile = async () => {
    if (!supabase || name.trim().length < 2) { Alert.alert('Name required', 'Please enter your full name.'); return; }
    setSaving(true);
    const { error } = await supabase.from('customer_profiles').upsert({
      user_id: session.user.id, full_name: name.trim(), phone: phone.trim() || null, updated_at: new Date().toISOString(),
    });
    if (!error) {
      const metadata = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
      if (metadata.error) Alert.alert('Profile saved', 'Your profile was saved, but the account display name could not be refreshed.');
      else Alert.alert('Saved', 'Your profile has been updated.');
    } else Alert.alert('Could not save profile', error.message);
    setSaving(false);
  };

  const saveAddress = async () => {
    if (!supabase) return;
    if (recipient.trim().length < 2 || addressPhone.trim().length < 7 || line.trim().length < 5) {
      Alert.alert('Complete the address', 'Enter the recipient name, phone number and full delivery address.');
      return;
    }
    setSaving(true);
    const makeDefault = addresses.length === 0;
    const { error } = await supabase.from('customer_addresses').insert({
      user_id: session.user.id, label: label.trim() || 'Other', recipient_name: recipient.trim(),
      phone: addressPhone.trim(), address_line: line.trim(), area: area.trim() || null,
      landmark: landmark.trim() || null, delivery_instructions: instructions.trim() || null, is_default: makeDefault,
    });
    setSaving(false);
    if (error) { Alert.alert('Could not save address', error.message); return; }
    setShowForm(false); setRecipient(''); setLine(''); setArea(''); setLandmark(''); setInstructions('');
    await load();
  };

  const removeAddress = (id: string) => Alert.alert('Delete address?', 'This saved address will be removed from your account.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => {
      const { error } = await supabase!.from('customer_addresses').delete().eq('id', id).eq('user_id', session.user.id);
      if (error) Alert.alert('Could not delete address', error.message); else await load();
    } },
  ]);

  const setDefault = async (id: string) => {
    if (!supabase) return;
    setSaving(true);
    const clear = await supabase.from('customer_addresses').update({ is_default: false }).eq('user_id', session.user.id);
    const update = clear.error ? clear : await supabase.from('customer_addresses').update({ is_default: true }).eq('id', id).eq('user_id', session.user.id);
    setSaving(false);
    if (update.error) Alert.alert('Could not update default', update.error.message); else await load();
  };

  return <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View style={s.profileHero}>
      <View style={s.avatar}><Text style={s.avatarText}>{(name.trim()[0] || 'J').toUpperCase()}</Text></View>
      <Text style={s.title}>My account</Text>
      <Text style={s.sub}>Your details and delivery places</Text>
    </View>
    <Text style={s.section}>PERSONAL DETAILS</Text>
    <Text style={s.label}>FULL NAME</Text>
    <TextInput value={name} onChangeText={setName} placeholder="Your full name" style={s.input} placeholderTextColor={C.muted} />
    <Text style={s.label}>VERIFIED MOBILE NUMBER</Text>
    <TextInput value={phone} onChangeText={setPhone} placeholder="+977..." style={s.input} keyboardType="phone-pad" placeholderTextColor={C.muted} />
    <Pressable disabled={saving} onPress={saveProfile} style={s.primary}>{saving ? <ActivityIndicator color={C.cream}/> : <Text style={s.primaryText}>SAVE PROFILE</Text>}</Pressable>

    <View style={s.addressHeading}><Text style={s.section}>SAVED ADDRESSES</Text><Pressable onPress={() => setShowForm(!showForm)}><Text style={s.add}>{showForm ? 'CANCEL' : '+ ADD NEW'}</Text></Pressable></View>
    {showForm && <View style={s.form}>
      <Text style={s.label}>ADDRESS LABEL</Text><View style={s.chips}>{['Home','Work','Other'].map(v=><Pressable key={v} onPress={()=>setLabel(v)} style={[s.chip,label===v&&s.chipActive]}><Text style={[s.chipText,label===v&&s.chipTextActive]}>{v}</Text></Pressable>)}</View>
      <Text style={s.label}>RECIPIENT NAME</Text><TextInput value={recipient} onChangeText={setRecipient} placeholder="Who will receive the order?" style={s.input} placeholderTextColor={C.muted}/>
      <Text style={s.label}>CONTACT NUMBER</Text><TextInput value={addressPhone} onChangeText={setAddressPhone} placeholder="+977..." keyboardType="phone-pad" style={s.input} placeholderTextColor={C.muted}/>
      <Text style={s.label}>FULL ADDRESS</Text><TextInput value={line} onChangeText={setLine} placeholder="House, street, ward..." style={s.input} placeholderTextColor={C.muted}/>
      <Text style={s.label}>AREA / CITY</Text><TextInput value={area} onChangeText={setArea} placeholder="e.g. Baneshwor, Kathmandu" style={s.input} placeholderTextColor={C.muted}/>
      <Text style={s.label}>NEARBY LANDMARK</Text><TextInput value={landmark} onChangeText={setLandmark} placeholder="Nearby school, shop or landmark" style={s.input} placeholderTextColor={C.muted}/>
      <Text style={s.label}>DELIVERY INSTRUCTIONS</Text><TextInput value={instructions} onChangeText={setInstructions} placeholder="Gate, floor or other helpful details" style={[s.input,s.multiline]} multiline placeholderTextColor={C.muted}/>
      <Pressable disabled={saving} onPress={saveAddress} style={s.primary}>{saving?<ActivityIndicator color={C.cream}/>:<Text style={s.primaryText}>SAVE ADDRESS</Text>}</Pressable>
    </View>}
    {busy ? <ActivityIndicator color={C.gold} style={{margin:24}}/> : addresses.length ? addresses.map(a=><View key={a.id} style={s.addressCard}>
      <View style={s.addressTop}><Text style={s.addressLabel}>{a.label}</Text>{a.is_default&&<Text style={s.default}>DEFAULT</Text>}</View>
      <Text style={s.addressName}>{a.recipient_name} · {a.phone}</Text>
      <Text style={s.addressText}>{a.address_line}{a.area ? ', '+a.area : ''}</Text>
      {!!a.landmark&&<Text style={s.addressMeta}>Near {a.landmark}</Text>}
      {!!a.delivery_instructions&&<Text style={s.addressMeta}>{a.delivery_instructions}</Text>}
      <View style={s.actions}>{!a.is_default&&<Pressable onPress={()=>setDefault(a.id)}><Text style={s.action}>MAKE DEFAULT</Text></Pressable>}<Pressable onPress={()=>removeAddress(a.id)}><Text style={[s.action,{color:C.red}]}>DELETE</Text></Pressable></View>
    </View>) : <View style={s.empty}><Text style={s.emptyTitle}>No saved addresses yet</Text><Text style={s.emptyText}>Add your home or work address to make your next order quicker.</Text></View>}
    <Pressable onPress={() => Alert.alert('Sign out?', 'You can sign in again using your phone number and OTP.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { void supabase?.auth.signOut(); } }])} style={s.signout}><Text style={s.signoutText}>SIGN OUT</Text></Pressable>
    <Text style={s.note}>Your saved profile and addresses are private to your signed-in account.</Text>
  </ScrollView>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.cream},content:{padding:18,paddingBottom:40},
 profileHero:{backgroundColor:C.wine,borderRadius:16,padding:22,alignItems:'center',marginBottom:22},
 avatar:{width:58,height:58,borderRadius:29,backgroundColor:C.gold,alignItems:'center',justifyContent:'center'},
 avatarText:{color:C.wine,fontSize:27,fontWeight:'900'},title:{color:C.cream,fontSize:23,fontWeight:'900',marginTop:10},sub:{color:'#E8D9D0',fontSize:11,marginTop:4},
 section:{color:'#967044',fontSize:10,fontWeight:'900',letterSpacing:1.6,marginBottom:13},label:{color:'#806C61',fontSize:9,fontWeight:'900',letterSpacing:1.2,marginBottom:6,marginTop:7},
 input:{backgroundColor:C.paper,borderWidth:1,borderColor:C.line,borderRadius:9,paddingHorizontal:13,paddingVertical:12,color:C.ink,fontSize:12,marginBottom:8},
 primary:{backgroundColor:C.wine,borderRadius:9,padding:14,alignItems:'center',marginTop:5},primaryText:{color:C.cream,fontSize:10,fontWeight:'900',letterSpacing:1},
 addressHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:27},add:{color:C.wine,fontSize:10,fontWeight:'900'},
 form:{backgroundColor:C.paper,borderRadius:12,padding:14,borderWidth:1,borderColor:C.line,marginBottom:16},
 chips:{flexDirection:'row',gap:8,marginBottom:8},chip:{paddingVertical:8,paddingHorizontal:14,borderRadius:18,borderWidth:1,borderColor:C.line},chipActive:{backgroundColor:C.wine,borderColor:C.wine},chipText:{color:C.muted,fontSize:10,fontWeight:'700'},chipTextActive:{color:C.cream},
 multiline:{minHeight:65,textAlignVertical:'top'},addressCard:{backgroundColor:C.paper,borderWidth:1,borderColor:C.line,borderRadius:12,padding:15,marginBottom:10},
 addressTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},addressLabel:{color:C.wine,fontSize:15,fontWeight:'900'},default:{color:'#477553',fontSize:8,fontWeight:'900',letterSpacing:1},
 addressName:{color:C.ink,fontSize:11,fontWeight:'800',marginTop:9},addressText:{color:C.ink,fontSize:12,lineHeight:18,marginTop:5},addressMeta:{color:C.muted,fontSize:10,lineHeight:15,marginTop:4},
 actions:{flexDirection:'row',gap:20,marginTop:13},action:{color:C.wine,fontSize:9,fontWeight:'900',letterSpacing:.7},
 empty:{backgroundColor:C.paper,borderRadius:12,padding:20,alignItems:'center',borderWidth:1,borderColor:C.line},emptyTitle:{color:C.ink,fontSize:13,fontWeight:'800'},emptyText:{color:C.muted,fontSize:11,lineHeight:17,textAlign:'center',marginTop:6},
 signout:{alignItems:'center',padding:13,marginTop:18,borderWidth:1,borderColor:C.line,borderRadius:9},signoutText:{color:C.red,fontSize:10,fontWeight:'900',letterSpacing:1},
 note:{color:C.muted,fontSize:9,lineHeight:15,textAlign:'center',marginTop:20}
});