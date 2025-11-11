// app/index.tsx
import { View, Text } from 'react-native';
import { Link, Redirect } from 'expo-router';

export default function Index() {
  // Si quieres redirigir directamente a los tabs:
  return <Redirect href="/(tabs)" />;
  
  // O si quieres una pantalla de inicio:
  /*
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>Bienvenido</Text>
      <Link href="/(tabs)">
        <Text>Entrar a la app</Text>
      </Link>
    </View>
  );
  */
}