import { supabase } from "@/src/data/services/supabaseClient";
import { Usuario } from "../../models/Usuario";

/**
 * AuthUseCase - Caso de Uso de Autenticación
 *
 * Contiene toda la lógica de negocio relacionada con autenticación:
 * - Registro de usuarios
 * - Inicio de sesión
 * - Cierre de sesión
 * - Obtener usuario actual
 * - Escuchar cambios de autenticación
 *
 * Este UseCase es el "cerebro" de la autenticación.
 * Los componentes no hablan directamente con Supabase, sino con este UseCase.
 */

export class AuthUseCase {
    /**
     * Registrar nuevo usuario
     *
     * @param email - Email del usuario
     * @param password - Contraseña (mínimo 6 caracteres)
     * @param rol - Tipo de usuario: "chef" o "usuario"
     * @returns Objeto con success y datos o error
     */
    async registrar(email: string, password: string, rol: "chef" | "usuario") {
        try {
            console.log("🚀 REGISTRANDO:", email, "como", rol);

            // PASO 1: Crear usuario en Supabase Auth
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email,
                password,
            });

            if (authError) throw authError;
            if (!authData.user) throw new Error("No se pudo crear el usuario");

            console.log("✅ Usuario Auth creado:", authData.user.id);

            // ✅ ESPERAR 3 segundos para que cualquier trigger se ejecute
            console.log("⏳ Esperando...");
            await new Promise(resolve => setTimeout(resolve, 3000));

            // ✅ VERIFICAR si el usuario YA EXISTE en la tabla
            const { data: usuarioExistente, error: selectError } = await supabase
                .from("usuarios")
                .select("id, rol")
                .eq("id", authData.user.id)
                .maybeSingle();  // ✅ Usar maybeSingle en lugar de single

            console.log("🔍 Usuario existe?:", usuarioExistente, "Error:", selectError);

            if (usuarioExistente) {
                // ✅ USUARIO EXISTE - ACTUALIZAR rol
                console.log("🔄 Usuario ya existe, actualizando rol a:", rol);
                const { error: updateError } = await supabase
                    .from("usuarios")
                    .update({ rol: rol })
                    .eq("id", authData.user.id);

                if (updateError) {
                    console.error("❌ Error actualizando:", updateError);
                    throw updateError;
                }
                console.log("✅ Rol actualizado a:", rol);
            } else {
                // ✅ USUARIO NO EXISTE - CREAR NUEVO
                console.log("🛠️ Creando nuevo usuario con rol:", rol);
                const { error: insertError } = await supabase
                    .from("usuarios")
                    .insert({
                        id: authData.user.id,
                        email: authData.user.email,
                        rol: rol
                    });

                if (insertError) {
                    console.error("❌ Error insertando:", insertError);
                    throw insertError;
                }
                console.log("✅ Usuario creado con rol:", rol);
            }

            // ✅ VERIFICACIÓN FINAL
            const { data: usuarioFinal } = await supabase
                .from("usuarios")
                .select("id, email, rol")
                .eq("id", authData.user.id)
                .single();

            console.log("🎉 USUARIO FINAL:", usuarioFinal);

            return { success: true, user: authData.user };
        } catch (error: any) {
            console.error("💥 ERROR en registro:", error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Iniciar sesión
     *
     * @param email - Email del usuario
     * @param password - Contraseña
     * @returns Objeto con success y datos o error
     */
    async iniciarSesion(email: string, password: string) {
        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) throw error;
            return { success: true, user: data.user };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Cerrar sesión
     */
    async cerrarSesion() {
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            return { success: true };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Obtener usuario actual con toda su información
     *
     * @returns Usuario completo o null si no hay sesión
     */
    async obtenerUsuarioActual(): Promise<Usuario | null> {
        try {
            console.log("🔍 Obteniendo usuario actual...");

            const { data: { user }, error: authError } = await supabase.auth.getUser();

            if (authError) {
                console.error("❌ Error obteniendo usuario de auth:", authError);
                return null;
            }

            if (!user) {
                console.log("👤 No hay usuario logueado");
                return null;
            }

            console.log("✅ Usuario de auth:", user.id, user.email);

            // Obtener datos de la tabla usuarios
            const { data, error } = await supabase
                .from("usuarios")
                .select("*")
                .eq("id", user.id)
                .single();

            if (error) {
                console.error("❌ Error obteniendo usuario de tabla:", error);
                return null;
            }

            console.log("✅ Usuario de tabla:", data);

            // ✅ VERIFICAR que el rol no sea NULL
            if (data.rol === null) {
                console.warn("⚠️ Usuario tiene rol NULL, corrigiendo...");
                const { error: updateError } = await supabase
                    .from("usuarios")
                    .update({ rol: 'usuario' })
                    .eq("id", user.id);

                if (!updateError) {
                    data.rol = 'usuario';
                }
            }

            return data as Usuario;
        } catch (error) {
            console.error("💥 Error obteniendo usuario:", error);
            return null;
        }
    }

    /**
     * Escuchar cambios de autenticación
     *
     * Esta función permite reaccionar en tiempo real cuando:
     * - Un usuario inicia sesión
     * - Un usuario cierra sesión
     * - El token expira y se refresca
     *
     * @param callback - Función que se ejecuta cuando hay cambios
     * @returns Suscripción que debe limpiarse al desmontar
     */
    onAuthStateChange(callback: (usuario: Usuario | null) => void) {
        return supabase.auth.onAuthStateChange(async (event, session) => {
            if (session?.user) {
                // Hay sesión activa: obtener datos completos
                const usuario = await this.obtenerUsuarioActual();
                callback(usuario);
            } else {
                // No hay sesión: retornar null
                callback(null);
            }
        });
    }
}
