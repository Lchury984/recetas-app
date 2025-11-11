import { useRouter } from "expo-router";
import { useAuth } from "../../src/presentation/hooks/useAuth";
import { useEffect, useState } from "react";
import {
  View,
  ActivityIndicator,
  Text,
  StyleSheet,
  TouchableOpacity
} from "react-native";
import { colors, fontSize, spacing } from "../../src/styles/theme";
import { globalStyles } from "../../src/styles/globalStyles";

export default function ExploreScreen() {
  const router = useRouter();
  const { usuario } = useAuth();
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    console.log("🔍 Explore - Usuario rol:", usuario?.rol);
    console.log("🔍 Explore - Usuario completo:", usuario);

    if (usuario) {
      // Si es chef, redirigir a crear receta
      if (usuario.rol === "chef") {
        console.log("✅ Redirigiendo CHEF a crear receta");
        router.replace("/recipe/crear");
      } else {
        console.log("❌ Usuario NO es chef, mostrando pantalla de exploración");
        setCargando(false);
      }
    } else {
      console.log("❌ No hay usuario logueado en explore");
      setCargando(false);
    }
  }, [usuario]);

  // Si está cargando, mostrar spinner
  if (cargando) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.textoCargando}>Cargando...</Text>
      </View>
    );
  }

  // Si no es chef, mostrar pantalla de exploración para usuarios normales
  return (
    <View style={globalStyles.container}>
      <View style={styles.contenido}>
        <Text style={styles.titulo}>Explorar Recetas</Text>

        {usuario ? (
          <>
            <Text style={styles.descripcion}>
              Hola {usuario.email}! 👋
            </Text>
            <Text style={styles.descripcion}>
              Como usuario, puedes explorar y buscar recetas en la pestaña de inicio.
            </Text>
            <Text style={styles.descripcion}>
              Los chefs pueden crear nuevas recetas, pero actualmente tienes rol de "usuario".
            </Text>

            <TouchableOpacity
              style={[globalStyles.button, globalStyles.buttonSecondary, styles.boton]}
              onPress={() => router.push("/(tabs)")}
            >
              <Text style={globalStyles.buttonText}>🏠 Ir al Inicio</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.descripcion}>
              Inicia sesión para explorar recetas creadas por nuestros chefs.
            </Text>

            <TouchableOpacity
              style={[globalStyles.button, globalStyles.buttonPrimary, styles.boton]}
              onPress={() => router.push("/auth/login")}
            >
              <Text style={globalStyles.buttonText}>🔐 Iniciar Sesión</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  contenido: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  titulo: {
    fontSize: fontSize.xxl,
    fontWeight: "bold",
    color: colors.textPrimary,
    marginBottom: spacing.lg,
    textAlign: "center",
  },
  descripcion: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: spacing.md,
    lineHeight: 22,
  },
  textoCargando: {
    marginTop: spacing.md,
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  boton: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
});