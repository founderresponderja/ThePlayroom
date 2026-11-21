import { Text, View } from 'react-native';

export default function App() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F0A0C' }}>
      <Text style={{ color: '#F7E9ED', fontSize: 24, fontWeight: '400' }}>The Playroom</Text>
      <Text style={{ color: '#B39CA3', marginTop: 12 }}>Mobile skeleton ready for Expo.</Text>
    </View>
  );
}
