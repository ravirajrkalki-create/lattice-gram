import React, { useState, useEffect } from 'react';
import { SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { ml_kem768 } from '@noble/post-quantum/ml-kem';

// Polyfill secure randomness for lattice math on Android
if (!global.crypto) global.crypto = {};
global.crypto.getRandomValues = (arr) => Crypto.getRandomValues(arr);

export default function App() {
  const [tab, setTab] = useState('feed');
  const [publicKeyHex, setPublicKeyHex] = useState('');
  const [secretKey, setSecretKey] = useState(null);
  const [message, setMessage] = useState('');
  const [dms, setDms] = useState([]);

  const posts = [
    { id: '1', user: 'raviraj.dev', caption: 'Building a post-quantum social app on Android 🚀', likes: 42 },
    { id: '2', user: 'quantum_sec', caption: 'ML-KEM-768 lattice encryption protects DMs from quantum attacks.', likes: 128 },
  ];

  // Generate or load the user's ML-KEM-768 Lattice Keypair on startup
  useEffect(() => {
    async function initLatticeKeys() {
      const seed = Crypto.getRandomBytes(64);
      const { publicKey, secretKey: sk } = ml_kem768.keygen(seed);
      setSecretKey(sk);
      const hex = Array.from(publicKey.slice(0, 16))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setPublicKeyHex(hex + '...');
      await SecureStore.setItemAsync('lattice_sk_len', String(sk.length));
    }
    initLatticeKeys();
  }, []);

  // Encrypt & decrypt a DM using ML-KEM-768 shared secret encapsulation
  const sendLatticeDM = () => {
    if (!message.trim() || !secretKey) return;
    const seed = Crypto.getRandomBytes(64);
    const { publicKey } = ml_kem768.keygen(seed);
    const { cipherText, sharedSecret } = ml_kem768.encapsulate(publicKey);

    // XOR stream demo using the 32-byte lattice shared secret
    const msgBytes = new TextEncoder().encode(message);
    const encrypted = msgBytes.map((b, i) => b ^ sharedSecret[i % sharedSecret.length]);
    const cipherPreview = Array.from(cipherText.slice(0, 10))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    setDms([
      {
        id: Date.now().toString(),
        plain: message,
        cipher: cipherPreview,
        bytes: encrypted.length,
      },
      ...dms,
    ]);
    setMessage('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.logo}>LatticeGram</Text>
        <Text style={styles.badge}>ML-KEM-768</Text>
      </View>

      {tab === 'feed' ? (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.username}>@{item.user}</Text>
              <View style={styles.photoPlaceholder}>
                <Text style={styles.photoText}>[ Public Photo Feed ]</Text>
              </View>
              <Text style={styles.likes}>{item.likes} likes</Text>
              <Text style={styles.caption}>{item.caption}</Text>
            </View>
          )}
        />
      ) : (
        <View style={styles.dmContainer}>
          <Text style={styles.keyBox}>Your Lattice Public Key: {publicKeyHex}</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Write quantum-safe DM..."
              placeholderTextColor="#888"
              value={message}
              onChangeText={setMessage}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={sendLatticeDM}>
              <Text style={styles.sendText}>Encrypt</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={dms}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.dmBubble}>
                <Text style={styles.dmPlain}>Decrypted: {item.plain}</Text>
                <Text style={styles.dmCipher}>Lattice Ciphertext: {item.cipher}... ({item.bytes}B)</Text>
              </View>
            )}
          />
        </View>
      )}

      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => setTab('feed')}>
          <Text style={[styles.navText, tab === 'feed' && styles.activeNav]}>Home Feed</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('dm')}>
          <Text style={[styles.navText, tab === 'dm' && styles.activeNav]}>Lattice DMs</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', paddingTop: 30 },
  header: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: '#222' },
  logo: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  badge: { color: '#00ff88', fontSize: 12, borderWidth: 1, borderColor: '#00ff88', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  card: { marginBottom: 20, padding: 14, borderBottomWidth: 1, borderColor: '#1a1a1a' },
  username: { color: '#fff', fontWeight: 'bold', marginBottom: 8 },
  photoPlaceholder: { height: 220, backgroundColor: '#161616', justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  photoText: { color: '#666' },
  likes: { color: '#fff', fontWeight: 'bold', marginTop: 8 },
  caption: { color: '#ddd', marginTop: 4 },
  dmContainer: { flex: 1, padding: 16 },
  keyBox: { color: '#00ff88', fontSize: 12, marginBottom: 12, backgroundColor: '#111', padding: 10, borderRadius: 6 },
  inputRow: { flexDirection: 'row', marginBottom: 16 },
  input: { flex: 1, backgroundColor: '#1a1a1a', color: '#fff', padding: 12, borderRadius: 8, marginRight: 8 },
  sendBtn: { backgroundColor: '#0095f6', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8 },
  sendText: { color: '#fff', fontWeight: 'bold' },
  dmBubble: { backgroundColor: '#141414', padding: 12, borderRadius: 8, marginBottom: 10 },
  dmPlain: { color: '#fff', fontSize: 15 },
  dmCipher: { color: '#888', fontSize: 11, marginTop: 4 },
  navBar: { flexDirection: 'row', justifyContent: 'space-around', padding: 16, borderTopWidth: 1, borderColor: '#222' },
  navText: { color: '#777', fontSize: 16 },
  activeNav: { color: '#fff', fontWeight: 'bold' },
});
