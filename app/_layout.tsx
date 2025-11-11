import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { useAuth } from "../src/presentation/hooks/useAuth";
import { ActivityIndicator, View } from "react-native";
import { colors } from "../src/styles/theme";

export default function RootLayout() {
  const { usuario, cargando } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [verificandoSesion, setVerificandoSesion] = useState(true);

  useEffect(() => {
    // Esperar a que termine de cargar la verificación inicial
    if (!cargando) {
      setVerificandoSesion(false);
      
      // Determinar si estamos en rutas de auth
      const enAuth = segments[0] === "auth";

      // REGLA 1: Si NO hay usuario y NO está en auth → Redirigir a login
      if (!usuario && !enAuth) {
        router.replace("/auth/login");
      }
      // REGLA 2: Si HAY usuario y está en auth → Redirigir a tabs
      else if (usuario && enAuth) {
        router.replace("/(tabs)");
      }
    }
  }, [usuario, segments, cargando]);

  // Mostrar loading mientras verifica la sesión persistente
  if (verificandoSesion) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen name="recipe" options={{ headerShown: false }} />
    </Stack>
  );
}