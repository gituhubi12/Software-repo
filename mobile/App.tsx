import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import AuthScreen from './src/components/AuthScreen';
import CustomerAccountScreen from './src/components/CustomerAccountScreen';
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from './src/lib/supabase';

type MenuItem = {
  id: string;
  category_name: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
};

type CartItem = MenuItem & { quantity: number };
type OrderType = 'delivery' | 'takeaway' | 'dine_in';
type TrackedOrder = {
  order_number: number;
  status: string;
  order_type: string;
  total_amount: number;
  currency: string;
  created_at: string;
  items: { name: string; quantity: number; line_total: number }[];
};

const HERO_IMAGE = 'https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=1400&q=90';
const FALLBACK_DISH = 'https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=700&q=85';
const money = (value: number) => 'Rs. ' + new Intl.NumberFormat('en-NP', { maximumFractionDigits: 0 }).format(value);

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [categories, setCategories] = useState<string[]>(['All']);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menuError, setMenuError] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmation, setConfirmation] = useState<{ number: number; token: string; total: number } | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingToken, setTrackingToken] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [activeTab, setActiveTab] = useState<'home' | 'menu' | 'track' | 'account'>('home');
  const [menuOffset, setMenuOffset] = useState(0);
  const mainScrollRef = useRef<ScrollView>(null);

  const loadMenu = async (quiet = false) => {
    if (!supabase) {
      setMenuError('Connect the app to the existing Supabase project using mobile/.env before loading the live menu.');
      setLoading(false);
      return;
    }
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setMenuError('');
    const { data, error } = await supabase.rpc('get_customer_menu');
    if (error) {
      setMenuError('We could not load the menu. Please check your connection and try again.');
    } else {
      const rows = (data ?? []) as MenuItem[];
      setMenu(rows);
      setCategories(['All', ...Array.from(new Set(rows.map((item) => item.category_name || 'Menu')))]);
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) {
        setSession(data.session);
        setAuthReady(true);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      if (nextSession) setAuthOpen(false);
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) return;
    if (session.user.phone) setCustomerPhone(session.user.phone);
    const savedName = session.user.user_metadata?.full_name;
    if (typeof savedName === 'string' && savedName.trim()) setCustomerName(savedName.trim());
    void (async () => {
      const [profile, address] = await Promise.all([
        supabase.from('customer_profiles').select('full_name, phone').eq('user_id', session.user.id).maybeSingle(),
        supabase.from('customer_addresses').select('address_line, area, phone, recipient_name').eq('user_id', session.user.id).eq('is_default', true).maybeSingle(),
      ]);
      if (profile.data?.full_name) setCustomerName(profile.data.full_name);
      if (profile.data?.phone) setCustomerPhone(profile.data.phone);
      if (address.data) {
        setCustomerName(address.data.recipient_name || profile.data?.full_name || customerName);
        setCustomerPhone(address.data.phone || profile.data?.phone || session.user.phone || '');
        setDeliveryAddress([address.data.address_line, address.data.area].filter(Boolean).join(', '));
      }
    })();
  }, [session]);

  useEffect(() => {
    void loadMenu();
  }, []);



  const visibleMenu = useMemo(() => {
    const term = search.trim().toLowerCase();
    return menu.filter((item) => {
      const matchesCategory = category === 'All' || item.category_name === category;
      const matchesSearch = !term || [item.name, item.description, item.category_name]
        .some((value) => (value || '').toLowerCase().includes(term));
      return matchesCategory && matchesSearch;
    });
  }, [menu, category, search]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  const addToCart = (item: MenuItem) => {
    setCart((current) => {
      const existing = current.find((entry) => entry.id === item.id);
      if (existing) {
        return current.map((entry) => entry.id === item.id
          ? { ...entry, quantity: Math.min(20, entry.quantity + 1) }
          : entry);
      }
      return [...current, { ...item, quantity: 1 }];
    });
  };

  const changeQuantity = (id: string, amount: number) => {
    setCart((current) => current
      .map((item) => item.id === id ? { ...item, quantity: item.quantity + amount } : item)
      .filter((item) => item.quantity > 0 && item.quantity <= 20));
  };

  const trackOrder = async () => {
    if (!supabase) {
      setTrackingError('Connect the app to Supabase before tracking orders.');
      return;
    }
    const number = Number(trackingNumber.trim());
    if (!Number.isSafeInteger(number) || number <= 0 || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trackingToken.trim())) {
      setTrackingError('Enter the order number and the complete private tracking code from your confirmation.');
      return;
    }
    setTrackingLoading(true);
    setTrackingError('');
    setTrackedOrder(null);
    const { data, error } = await supabase.rpc('get_customer_order_status', {
      p_order_number: number,
      p_tracking_token: trackingToken.trim(),
    });
    setTrackingLoading(false);
    if (error || !data) {
      setTrackingError('We could not find that order. Check the order number and private tracking code.');
      return;
    }
    setTrackedOrder(data as TrackedOrder);
  };

  const placeOrder = async () => {
    if (!supabase) {
      Alert.alert('App setup needed', 'Add the Supabase URL and public anon/publishable key to mobile/.env first.');
      return;
    }
    if (customerName.trim().length < 2 || customerPhone.trim().length < 7) {
      Alert.alert('Check your details', 'Please enter your name and a valid phone number.');
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.trim().length < 5) {
      Alert.alert('Delivery address needed', 'Please enter your delivery address.');
      return;
    }
    if (!cart.length) return;

    setPlacingOrder(true);
    const { data, error } = await supabase.rpc('submit_customer_order', {
      p_customer_name: customerName.trim(),
      p_customer_phone: customerPhone.trim(),
      p_order_type: orderType,
      p_delivery_address: orderType === 'delivery' ? deliveryAddress.trim() : null,
      p_notes: notes.trim() || null,
      p_items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
    });
    setPlacingOrder(false);

    if (error) {
      Alert.alert('Order not submitted', error.message || 'Please try again or contact Jays Biryani.');
      return;
    }

    const result = data as { order_number: number; tracking_token: string; total_amount: number };
    setConfirmation({ number: result.order_number, token: result.tracking_token, total: Number(result.total_amount) });
    setCart([]);
    setCheckoutOpen(false);
  };

  if (!authReady) {
    return <SafeAreaView style={styles.safe}><StatusBar barStyle="dark-content" /><View style={styles.stateBox}><ActivityIndicator color={COLORS.gold} size="large" /><Text style={styles.stateText}>Opening your Jays Biryani account…</Text></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.topBar}>
        <View style={styles.brandMark}><Text style={styles.brandInitial}>J</Text></View>
        <View style={styles.brandCopy}>
          <Text style={styles.brandName}>JAYS BIRYANI</Text>
          <Text style={styles.brandTag}>BETTER TASTE TOGETHER</Text>
        </View>
        <Pressable style={styles.cartBadge} onPress={() => setCheckoutOpen(true)}>
          <Text style={styles.cartIcon}>🛍</Text>
          <Text style={styles.cartBadgeText}>{cartCount}</Text>
        </Pressable>
      </View>

      <ScrollView ref={mainScrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <ImageBackground source={{ uri: HERO_IMAGE }} imageStyle={styles.heroImage} style={styles.hero}>
          <View style={styles.heroShade} />
          <View style={styles.heroContent}>
            <Text style={styles.heroEyebrow}>KATHMANDU · NEPAL</Text>
            <Text style={styles.heroTitle}>Bring everyone{ '\n' }to the table.</Text>
            <Text style={styles.heroSubtitle}>A taste worth sharing. Made for the moments we share.</Text>
            <Pressable style={styles.heroButton} onPress={() => {
              setCategory('All');
              setSearch('');
            }}>
              <Text style={styles.heroButtonText}>EXPLORE OUR MENU  →</Text>
            </Pressable>
          </View>
          <View style={styles.heroStamp}><Text style={styles.heroStampText}>JAYS{ '\n' }BIRYANI</Text></View>
        </ImageBackground>

        <View onLayout={(event) => setMenuOffset(event.nativeEvent.layout.y)} style={styles.sectionHeading}>
          <View>
            <Text style={styles.eyebrow}>FRESH FROM OUR KITCHEN</Text>
            <Text style={styles.sectionTitle}>Find your favourite</Text>
          </View>
          <Pressable onPress={() => loadMenu(true)} style={styles.refreshButton}>
            <Text style={styles.refreshText}>{refreshing ? 'Loading…' : '↻ Refresh'}</Text>
          </Pressable>
        </View>

        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search biryani, momo, drinks…"
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {categories.map((item) => (
            <Pressable key={item} onPress={() => setCategory(item)} style={[styles.categoryChip, category === item && styles.categoryChipActive]}>
              <Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}><ActivityIndicator color={COLORS.gold} size="large" /><Text style={styles.stateText}>Preparing our menu…</Text></View>
        ) : menuError ? (
          <View style={styles.stateBox}>
            <Text style={styles.stateTitle}>Menu temporarily unavailable</Text>
            <Text style={styles.stateText}>{menuError}</Text>
            <Pressable style={styles.retryButton} onPress={() => loadMenu()}><Text style={styles.retryText}>Try again</Text></Pressable>
          </View>
        ) : visibleMenu.length ? (
          <View style={styles.menuGrid}>
            {visibleMenu.map((item) => (
              <View key={item.id} style={styles.menuCard}>
                <Image source={{ uri: item.image_url || FALLBACK_DISH }} style={styles.dishImage} />
                <View style={styles.menuCardBody}>
                  <Text style={styles.dishCategory}>{item.category_name}</Text>
                  <Text style={styles.dishName} numberOfLines={2}>{item.name}</Text>
                  {!!item.description && <Text style={styles.dishDescription} numberOfLines={2}>{item.description}</Text>}
                  <View style={styles.dishFooter}>
                    <Text style={styles.dishPrice}>{money(Number(item.price))}</Text>
                    <Pressable style={styles.addButton} onPress={() => addToCart(item)}><Text style={styles.addButtonText}>＋ Add</Text></Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.stateBox}>
            <Text style={styles.stateTitle}>No dishes found</Text>
            <Text style={styles.stateText}>Try another search or choose a different category.</Text>
            <Pressable style={styles.retryButton} onPress={() => { setSearch(''); setCategory('All'); }}><Text style={styles.retryText}>Show all dishes</Text></Pressable>
          </View>
        )}

        <View style={styles.footerBrand}>
          <Text style={styles.footerTitle}>JAYS BIRYANI</Text>
          <Text style={styles.footerTag}>BETTER TASTE TOGETHER</Text>
          <Text style={styles.footerLocation}>Kathmandu, Nepal</Text>
        </View>
      </ScrollView>

      <View style={styles.bottomNav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Home" onPress={() => {
          setActiveTab('home');
          mainScrollRef.current?.scrollTo({ y: 0, animated: true });
        }} style={styles.navItem}>
          <Text style={[styles.navIcon, activeTab === 'home' && styles.navIconActive]}>⌂</Text>
          <Text style={[styles.navLabel, activeTab === 'home' && styles.navLabelActive]}>HOME</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={() => {
          setActiveTab('menu');
          mainScrollRef.current?.scrollTo({ y: Math.max(0, menuOffset - 10), animated: true });
        }} style={styles.navItem}>
          <Text style={[styles.navIcon, activeTab === 'menu' && styles.navIconActive]}>▦</Text>
          <Text style={[styles.navLabel, activeTab === 'menu' && styles.navLabelActive]}>MENU</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Track order" onPress={() => {
          setActiveTab('track');
          setTrackingOpen(true);
          setTrackingError('');
        }} style={styles.navItem}>
          <Text style={[styles.navIcon, activeTab === 'track' && styles.navIconActive]}>◷</Text>
          <Text style={[styles.navLabel, activeTab === 'track' && styles.navLabelActive]}>TRACK</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Account" onPress={() => {
          setActiveTab('account');
          setAuthOpen(true);
        }} style={styles.navItem}>
          <Text style={[styles.navIcon, activeTab === 'account' && styles.navIconActive]}>♙</Text>
          <Text style={[styles.navLabel, activeTab === 'account' && styles.navLabelActive]}>ACCOUNT</Text>
        </Pressable>
      </View>

      {cartCount > 0 && (
        <Pressable style={styles.checkoutBar} onPress={() => setCheckoutOpen(true)}>
          <View><Text style={styles.checkoutBarTitle}>View your order · {cartCount} items</Text><Text style={styles.checkoutBarSub}>{money(subtotal)} subtotal</Text></View>
          <Text style={styles.checkoutBarAction}>CHECKOUT  →</Text>
        </Pressable>
      )}

      <Modal visible={authOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAuthOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <View style={styles.modalHeader}>
            <View><Text style={styles.eyebrow}>JAYS BIRYANI</Text><Text style={styles.modalTitle}>Your account</Text></View>
            <Pressable onPress={() => setAuthOpen(false)} style={styles.closeButton}><Text style={styles.closeText}>×</Text></Pressable>
          </View>
          {session ? <CustomerAccountScreen session={session} /> : <AuthScreen />}
        </SafeAreaView>
      </Modal>

      <Modal visible={checkoutOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCheckoutOpen(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <KeyboardAvoidingView style={styles.modalFlex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.modalHeader}>
              <View><Text style={styles.eyebrow}>YOUR SELECTION</Text><Text style={styles.modalTitle}>Your order</Text></View>
              <Pressable onPress={() => setCheckoutOpen(false)} style={styles.closeButton}><Text style={styles.closeText}>×</Text></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              {cart.length ? cart.map((item) => (
                <View key={item.id} style={styles.cartRow}>
                  <View style={styles.cartItemCopy}><Text style={styles.cartItemName}>{item.name}</Text><Text style={styles.cartItemPrice}>{money(Number(item.price))} each</Text></View>
                  <View style={styles.quantityControls}>
                    <Pressable onPress={() => changeQuantity(item.id, -1)} style={styles.quantityButton}><Text style={styles.quantityText}>−</Text></Pressable>
                    <Text style={styles.quantityNumber}>{item.quantity}</Text>
                    <Pressable onPress={() => changeQuantity(item.id, 1)} style={styles.quantityButton}><Text style={styles.quantityText}>＋</Text></Pressable>
                  </View>
                </View>
              )) : <Text style={styles.stateText}>Your cart is empty. Add a dish to begin.</Text>}
              <View style={styles.subtotalRow}><Text style={styles.subtotalLabel}>Subtotal</Text><Text style={styles.subtotalValue}>{money(subtotal)}</Text></View>

              <Text style={styles.formSectionTitle}>Your details</Text>
              <TextInput value={customerName} onChangeText={setCustomerName} placeholder="Full name" placeholderTextColor={COLORS.muted} style={styles.formInput} autoCapitalize="words" />
              <TextInput value={customerPhone} onChangeText={setCustomerPhone} placeholder="Phone number" placeholderTextColor={COLORS.muted} style={styles.formInput} keyboardType="phone-pad" />

              <Text style={styles.formSectionTitle}>How would you like your order?</Text>
              <View style={styles.orderTypeRow}>
                {(['delivery', 'takeaway', 'dine_in'] as OrderType[]).map((type) => (
                  <Pressable key={type} onPress={() => setOrderType(type)} style={[styles.orderTypeChip, orderType === type && styles.orderTypeChipActive]}>
                    <Text style={[styles.orderTypeText, orderType === type && styles.orderTypeTextActive]}>{type === 'dine_in' ? 'Dine in' : type === 'takeaway' ? 'Pickup' : 'Delivery'}</Text>
                  </Pressable>
                ))}
              </View>
              {orderType === 'delivery' && <TextInput value={deliveryAddress} onChangeText={setDeliveryAddress} placeholder="Delivery address in Kathmandu" placeholderTextColor={COLORS.muted} style={[styles.formInput, styles.multilineInput]} multiline />}
              <TextInput value={notes} onChangeText={setNotes} placeholder="Order notes (optional)" placeholderTextColor={COLORS.muted} style={[styles.formInput, styles.multilineInput]} multiline />
              <Text style={styles.paymentNote}>This sends an order request to Jays Biryani. Payment arrangements are confirmed by the restaurant; in-app payment is not connected yet.</Text>
              <Pressable disabled={!cart.length || placingOrder} onPress={placeOrder} style={[styles.placeOrderButton, (!cart.length || placingOrder) && styles.buttonDisabled]}>
                {placingOrder ? <ActivityIndicator color={COLORS.wine} /> : <Text style={styles.placeOrderText}>PLACE ORDER · {money(subtotal)}</Text>}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      
      <Modal visible={trackingOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setTrackingOpen(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <View><Text style={styles.eyebrow}>ORDER UPDATES</Text><Text style={styles.modalTitle}>Track your order</Text></View>
            <Pressable onPress={() => setTrackingOpen(false)} style={styles.closeButton}><Text style={styles.closeText}>×</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.stateText}>Use the order number and private tracking code shown after checkout. Keep the code private.</Text>
            <Text style={styles.formSectionTitle}>Order number</Text>
            <TextInput value={trackingNumber} onChangeText={setTrackingNumber} placeholder="e.g. 1024" placeholderTextColor={COLORS.muted} style={styles.formInput} keyboardType="number-pad" />
            <Text style={styles.formSectionTitle}>Private tracking code</Text>
            <TextInput value={trackingToken} onChangeText={setTrackingToken} placeholder="Paste your tracking code" placeholderTextColor={COLORS.muted} style={styles.formInput} autoCapitalize="none" autoCorrect={false} />
            {!!trackingError && <Text style={styles.trackingError}>{trackingError}</Text>}
            <Pressable disabled={trackingLoading} onPress={trackOrder} style={[styles.placeOrderButton, trackingLoading && styles.buttonDisabled]}>
              {trackingLoading ? <ActivityIndicator color={COLORS.wine} /> : <Text style={styles.placeOrderText}>FIND MY ORDER</Text>}
            </Pressable>
            {trackedOrder && <View style={styles.trackingCard}>
              <Text style={styles.eyebrow}>ORDER #{trackedOrder.order_number}</Text>
              <Text style={styles.trackingStatus}>{String(trackedOrder.status).replace(/_/g, ' ').toUpperCase()}</Text>
              <Text style={styles.trackingMeta}>{String(trackedOrder.order_type).replace(/_/g, ' ')} · {new Date(trackedOrder.created_at).toLocaleString()}</Text>
              {trackedOrder.items?.map((item, index) => <View key={index} style={styles.trackedItem}>
                <Text style={styles.trackedItemName}>{item.quantity} × {item.name}</Text>
                <Text style={styles.trackedItemPrice}>{money(Number(item.line_total))}</Text>
              </View>)}
              <View style={styles.subtotalRow}><Text style={styles.subtotalLabel}>Order total</Text><Text style={styles.subtotalValue}>{money(Number(trackedOrder.total_amount))}</Text></View>
              <Text style={styles.stateText}>For changes or delivery questions, contact Jays Biryani at +977 9764304710.</Text>
            </View>}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={!!confirmation} animationType="fade" transparent onRequestClose={() => setConfirmation(null)}>
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmKicker}>JAYS BIRYANI</Text>
            <Text style={styles.confirmTitle}>Order received!</Text>
            <Text style={styles.confirmBody}>Your order request has been submitted. The restaurant will confirm the details.</Text>
            {confirmation && <>
              <Text style={styles.confirmLabel}>ORDER NUMBER</Text>
              <Text style={styles.confirmNumber}>#{confirmation.number}</Text>
              <Text style={styles.confirmLabel}>PRIVATE TRACKING CODE</Text>
              <Text selectable style={styles.confirmToken}>{confirmation.token}</Text>
              <Text style={styles.confirmTotal}>Order total · {money(confirmation.total)}</Text>
            </>}
            <Pressable style={styles.confirmButton} onPress={() => {
              if (confirmation) {
                setTrackingNumber(String(confirmation.number));
                setTrackingToken(confirmation.token);
                setTrackedOrder(null);
                setTrackingError('');
                setTrackingOpen(true);
              }
              setConfirmation(null);
            }}><Text style={styles.confirmButtonText}>TRACK THIS ORDER</Text></Pressable>
            <Pressable onPress={() => setConfirmation(null)} style={{ padding: 12 }}><Text style={{ color: COLORS.muted, fontSize: 10, fontWeight: '800' }}>CONTINUE SHOPPING</Text></Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const COLORS = {
  wine: '#2B1019',
  wineLight: '#4B1B2A',
  gold: '#C69B54',
  cream: '#F8F2E9',
  paper: '#FFFDF9',
  ink: '#34262A',
  muted: '#9A8D84',
  line: '#EDE3D8',
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.cream },
  topBar: { height: 68, paddingHorizontal: 18, backgroundColor: COLORS.wine, flexDirection: 'row', alignItems: 'center', elevation: 5 },
  brandMark: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, borderColor: COLORS.gold, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  brandInitial: { color: COLORS.gold, fontSize: 25, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontStyle: 'italic' },
  brandCopy: { flex: 1 },
  brandName: { color: COLORS.cream, fontSize: 15, fontWeight: '900', letterSpacing: 2 },
  brandTag: { color: COLORS.gold, fontSize: 8, letterSpacing: 2, marginTop: 4 },
  trackTopButton: { paddingVertical: 9, paddingHorizontal: 9, marginRight: 2 },
  accountButton: { paddingVertical: 9, paddingHorizontal: 8, marginRight: 6, borderWidth: 1, borderColor: 'rgba(198,155,84,.45)', borderRadius: 16 },
  accountButtonText: { color: COLORS.cream, fontSize: 8, fontWeight: '900', letterSpacing: .6 },
  trackTopText: { color: COLORS.gold, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  cartBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#492330', borderRadius: 20, paddingVertical: 9, paddingHorizontal: 12 },
  cartIcon: { fontSize: 15 },
  cartBadgeText: { color: COLORS.cream, fontWeight: '800', marginLeft: 6 },
  scrollContent: { paddingBottom: 190 },
  bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 66, backgroundColor: COLORS.paper, borderTopWidth: 1, borderTopColor: COLORS.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingBottom: Platform.OS === 'ios' ? 5 : 2, elevation: 16 },
  navItem: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navIcon: { color: COLORS.muted, fontSize: 21, lineHeight: 24, fontWeight: '700' },
  navIconActive: { color: COLORS.gold },
  navLabel: { color: COLORS.muted, fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  navLabelActive: { color: COLORS.wine },
  hero: { minHeight: 340, margin: 14, borderRadius: 20, overflow: 'hidden', justifyContent: 'center', backgroundColor: COLORS.wine },
  heroImage: { borderRadius: 18 },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(34, 9, 18, .67)' },
  heroContent: { padding: 25, maxWidth: 340 },
  heroEyebrow: { color: COLORS.gold, fontSize: 9, letterSpacing: 2.5, fontWeight: '800', marginBottom: 16 },
  heroTitle: { color: '#FFF8EF', fontSize: 39, lineHeight: 43, fontWeight: '800', letterSpacing: -1 },
  heroSubtitle: { color: '#F0E2D7', fontSize: 13, lineHeight: 20, marginTop: 14, maxWidth: 245 },
  heroButton: { alignSelf: 'flex-start', marginTop: 22, backgroundColor: COLORS.gold, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 5 },
  heroButtonText: { color: COLORS.wine, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  heroStamp: { position: 'absolute', right: 17, bottom: 18, borderWidth: 1, borderColor: 'rgba(239,204,146,.8)', padding: 9, borderRadius: 40, width: 68, height: 68, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-10deg' }] },
  heroStampText: { color: '#F5D9A6', fontSize: 9, fontWeight: '900', letterSpacing: 1, textAlign: 'center', lineHeight: 13 },
  sectionHeading: { marginHorizontal: 20, marginTop: 12, marginBottom: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  eyebrow: { color: '#A17C4B', fontSize: 9, letterSpacing: 2, fontWeight: '800' },
  sectionTitle: { color: COLORS.ink, fontSize: 24, fontWeight: '800', marginTop: 5 },
  refreshButton: { paddingVertical: 8, paddingHorizontal: 10 },
  refreshText: { color: COLORS.wineLight, fontSize: 11, fontWeight: '700' },
  searchBox: { marginHorizontal: 20, backgroundColor: COLORS.paper, borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, height: 49 },
  searchIcon: { fontSize: 25, color: COLORS.gold, marginRight: 9 },
  searchInput: { flex: 1, color: COLORS.ink, fontSize: 13 },
  categoryRow: { paddingHorizontal: 20, paddingVertical: 16, gap: 8 },
  categoryChip: { borderWidth: 1, borderColor: '#E2D4C6', borderRadius: 22, paddingVertical: 9, paddingHorizontal: 15, backgroundColor: '#FFFDF9' },
  categoryChipActive: { backgroundColor: COLORS.wine, borderColor: COLORS.wine },
  categoryText: { color: '#75645D', fontSize: 11, fontWeight: '700' },
  categoryTextActive: { color: COLORS.cream },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 16, rowGap: 13 },
  menuCard: { width: '48.3%', borderRadius: 15, overflow: 'hidden', backgroundColor: COLORS.paper, borderWidth: 1, borderColor: COLORS.line, elevation: 2 },
  dishImage: { width: '100%', height: 132, backgroundColor: '#E9DFD4' },
  menuCardBody: { padding: 11 },
  dishCategory: { color: '#A17C4B', fontSize: 8, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
  dishName: { color: COLORS.ink, fontSize: 13, fontWeight: '800', marginTop: 5, minHeight: 34 },
  dishDescription: { color: COLORS.muted, fontSize: 9, lineHeight: 13, marginTop: 3, minHeight: 25 },
  dishFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  dishPrice: { color: COLORS.wine, fontSize: 12, fontWeight: '900' },
  addButton: { backgroundColor: COLORS.wine, borderRadius: 7, paddingVertical: 8, paddingHorizontal: 11 },
  addButtonText: { color: COLORS.cream, fontSize: 10, fontWeight: '900' },
  stateBox: { marginHorizontal: 20, marginTop: 12, padding: 25, borderRadius: 12, backgroundColor: COLORS.paper, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center' },
  stateTitle: { color: COLORS.ink, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  stateText: { color: COLORS.muted, fontSize: 12, textAlign: 'center', lineHeight: 19, marginTop: 8 },
  retryButton: { marginTop: 14, backgroundColor: COLORS.wine, borderRadius: 7, paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { color: COLORS.cream, fontSize: 11, fontWeight: '800' },
  footerBrand: { alignItems: 'center', paddingTop: 34, paddingBottom: 20, marginTop: 28, borderTopWidth: 1, borderTopColor: COLORS.line },
  footerTitle: { color: COLORS.wine, fontSize: 14, fontWeight: '900', letterSpacing: 3 },
  footerTag: { color: '#A17C4B', fontSize: 8, letterSpacing: 2, marginTop: 6 },
  footerLocation: { color: COLORS.muted, fontSize: 10, marginTop: 8 },
  checkoutBar: { position: 'absolute', bottom: 76, left: 12, right: 12, backgroundColor: COLORS.wine, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 8 },
  checkoutBarTitle: { color: COLORS.cream, fontSize: 12, fontWeight: '800' },
  checkoutBarSub: { color: '#D8BE9A', fontSize: 10, marginTop: 4 },
  checkoutBarAction: { color: COLORS.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  modalSafe: { flex: 1, backgroundColor: COLORS.cream },
  modalFlex: { flex: 1 },
  modalHeader: { paddingHorizontal: 20, paddingVertical: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.line },
  modalTitle: { color: COLORS.ink, fontSize: 24, fontWeight: '900', marginTop: 4 },
  closeButton: { width: 37, height: 37, borderRadius: 19, backgroundColor: '#F0E5D9', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: COLORS.wine, fontSize: 25, lineHeight: 28 },
  modalContent: { padding: 20, paddingBottom: 40 },
  cartRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  cartItemCopy: { flex: 1, paddingRight: 8 },
  cartItemName: { color: COLORS.ink, fontWeight: '800', fontSize: 13 },
  cartItemPrice: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quantityButton: { width: 29, height: 29, borderRadius: 15, backgroundColor: '#F0E5D9', alignItems: 'center', justifyContent: 'center' },
  quantityText: { color: COLORS.wine, fontSize: 17, fontWeight: '800' },
  quantityNumber: { color: COLORS.ink, fontSize: 12, fontWeight: '800' },
  subtotalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 17, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  subtotalLabel: { color: COLORS.muted, fontSize: 12 },
  subtotalValue: { color: COLORS.wine, fontSize: 16, fontWeight: '900' },
  formSectionTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '900', marginTop: 22, marginBottom: 10 },
  formInput: { backgroundColor: COLORS.paper, borderWidth: 1, borderColor: COLORS.line, borderRadius: 8, paddingHorizontal: 13, paddingVertical: 13, fontSize: 12, color: COLORS.ink, marginBottom: 10 },
  multilineInput: { minHeight: 72, textAlignVertical: 'top' },
  orderTypeRow: { flexDirection: 'row', gap: 7 },
  orderTypeChip: { flex: 1, paddingVertical: 11, borderRadius: 7, borderWidth: 1, borderColor: '#E2D4C6', alignItems: 'center', backgroundColor: COLORS.paper },
  orderTypeChipActive: { backgroundColor: COLORS.wine, borderColor: COLORS.wine },
  orderTypeText: { color: '#75645D', fontSize: 10, fontWeight: '700' },
  orderTypeTextActive: { color: COLORS.cream },
  paymentNote: { color: COLORS.muted, fontSize: 10, lineHeight: 16, marginTop: 5, marginBottom: 14 },
  placeOrderButton: { backgroundColor: COLORS.gold, paddingVertical: 16, alignItems: 'center', borderRadius: 8 },
  placeOrderText: { color: COLORS.wine, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  buttonDisabled: { opacity: 0.55 },
  trackingError: { color: '#A43131', fontSize: 11, lineHeight: 17, marginBottom: 12 },
  trackingCard: { marginTop: 22, backgroundColor: COLORS.paper, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: COLORS.line },
  trackingStatus: { color: COLORS.wine, fontSize: 24, fontWeight: '900', marginTop: 8, textTransform: 'capitalize' },
  trackingMeta: { color: COLORS.muted, fontSize: 10, marginTop: 6, marginBottom: 12 },
  trackedItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  trackedItemName: { color: COLORS.ink, fontSize: 11, flex: 1, paddingRight: 8 },
  trackedItemPrice: { color: COLORS.wine, fontSize: 11, fontWeight: '800' },
  confirmOverlay: { flex: 1, backgroundColor: 'rgba(20,8,13,.72)', justifyContent: 'center', padding: 22 },
  confirmCard: { backgroundColor: COLORS.paper, borderRadius: 16, padding: 24, alignItems: 'center' },
  confirmKicker: { color: '#A17C4B', fontSize: 9, letterSpacing: 2, fontWeight: '900' },
  confirmTitle: { color: COLORS.wine, fontSize: 27, fontWeight: '900', marginTop: 9 },
  confirmBody: { color: COLORS.muted, fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 8 },
  confirmLabel: { color: '#A17C4B', fontSize: 8, letterSpacing: 1.8, fontWeight: '900', marginTop: 20 },
  confirmNumber: { color: COLORS.wine, fontSize: 25, fontWeight: '900', marginTop: 4 },
  confirmToken: { color: COLORS.ink, fontSize: 10, marginTop: 7, textAlign: 'center' },
  confirmTotal: { color: COLORS.ink, fontSize: 12, fontWeight: '800', marginTop: 14 },
  confirmButton: { backgroundColor: COLORS.wine, borderRadius: 7, paddingVertical: 13, paddingHorizontal: 28, marginTop: 22 },
  confirmButtonText: { color: COLORS.cream, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
});
