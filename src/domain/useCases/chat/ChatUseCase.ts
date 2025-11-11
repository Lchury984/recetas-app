import { supabase } from "@/src/data/services/supabaseClient";
import { Mensaje, TypingUser } from "../../models/Mensaje";
import { RealtimeChannel } from "@supabase/supabase-js";

export class ChatUseCase {
    private channel: RealtimeChannel | null = null;
    private typingChannel: RealtimeChannel | null = null;
    private typingTimeout: number | null = null;
    private isSubscribed = false;
    private messageCallbacks: ((mensaje: Mensaje) => void)[] = [];

    // Obtener mensajes históricos
    async obtenerMensajes(limite: number = 50): Promise<Mensaje[]> {
        try {
            const { data, error } = await supabase
                .from("mensajes")
                .select(`
        *,
        usuarios!fk_usuario (
          id,
          email,
          rol,
          nombre,
          created_at
        )
      `)
                .order("created_at", { ascending: false })
                .limit(limite);

            if (error) {
                console.error("Error al obtener mensajes:", error);
                throw error;
            }

            console.log('📋 Mensajes históricos obtenidos:', data?.length);

            const mensajesFormateados = (data || []).map((msg: any) => {
                console.log('🔍 Procesando mensaje:', msg.id, 'Usuario:', msg.usuarios);
                return {
                    id: msg.id,
                    contenido: msg.contenido,
                    usuario_id: msg.usuario_id,
                    created_at: msg.created_at,
                    usuario: msg.usuarios ? {
                        email: msg.usuarios.email,
                        rol: msg.usuarios.rol,
                        nombre: msg.usuarios.nombre
                    } : undefined
                };
            });

            return mensajesFormateados.reverse() as Mensaje[];
        } catch (error) {
            console.error("Error al obtener mensajes:", error);
            return [];
        }
    }

    // Enviar un nuevo mensaje
    async enviarMensaje(contenido: string): Promise<{ success: boolean; error?: string }> {
        try {
            const { data: { user } } = await supabase.auth.getUser();

            if (!user) {
                return { success: false, error: "Usuario no autenticado" };
            }

            const { error } = await supabase
                .from("mensajes")
                .insert({
                    contenido,
                    usuario_id: user.id,
                });

            if (error) throw error;

            return { success: true };
        } catch (error: any) {
            console.error("Error al enviar mensaje:", error);
            return { success: false, error: error.message };
        }
    }

    // Suscribirse a nuevos mensajes en tiempo real
    // Suscribirse a nuevos mensajes en tiempo real
    suscribirseAMensajes(callback: (mensaje: Mensaje) => void) {
        console.log('📞 Registrando callback de mensajes');
        this.messageCallbacks.push(callback);

        // Si ya está suscrito, no crear otro canal
        if (this.isSubscribed) {
            console.log('✅ Ya está suscrito al canal de mensajes');
            return () => {
                this.messageCallbacks = this.messageCallbacks.filter(cb => cb !== callback);
                console.log('🗑️ Callback removido, callbacks restantes:', this.messageCallbacks.length);
            };
        }

        // Crear canal único para esta suscripción
        this.channel = supabase.channel('mensajes-channel-global');
        this.isSubscribed = true;

        console.log('🆕 Creando nueva suscripción global a mensajes');

        this.channel
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'mensajes'
                },
                async (payload) => {
                    console.log('📨 Nuevo mensaje recibido!', payload.new);

                    try {
                        // Obtener información completa del mensaje con el usuario
                        // FORMA CORRECTA: Usar la foreign key confirmada
                        const { data, error } = await supabase
                            .from("mensajes")
                            .select(`
              *,
              usuarios!fk_usuario (
                id,
                email,
                rol,
                nombre,
                created_at
              )
            `)
                            .eq('id', payload.new.id)
                            .single();

                        let mensajeFinal: Mensaje;

                        if (error || !data) {
                            console.error('⚠️ Error al obtener mensaje completo:', error);
                            console.log('🔍 Intentando obtener información del usuario por separado...');

                            // Si falla el JOIN, intentar obtener el usuario por separado
                            const { data: usuarioData, error: usuarioError } = await supabase
                                .from("usuarios")
                                .select("email, rol, nombre")
                                .eq("id", payload.new.usuario_id)
                                .single();

                            if (usuarioError) {
                                console.error('❌ Error al obtener usuario:', usuarioError);
                                // Fallback final
                                mensajeFinal = {
                                    id: payload.new.id,
                                    contenido: payload.new.contenido,
                                    usuario_id: payload.new.usuario_id,
                                    created_at: payload.new.created_at,
                                    usuario: {
                                        email: 'Usuario desconocido',
                                        rol: 'usuario',
                                        nombre: null
                                    }
                                };
                            } else {
                                mensajeFinal = {
                                    id: payload.new.id,
                                    contenido: payload.new.contenido,
                                    usuario_id: payload.new.usuario_id,
                                    created_at: payload.new.created_at,
                                    usuario: {
                                        email: usuarioData.email || 'Sin email',
                                        rol: usuarioData.rol || 'usuario',
                                        nombre: usuarioData.nombre
                                    }
                                };
                            }
                        } else {
                            console.log('✅ Datos obtenidos correctamente:', data);

                            // FORMA CORRECTA: Acceder a los datos del usuario
                            const usuarioInfo = data.usuarios;
                            console.log('👤 Información del usuario desde JOIN:', usuarioInfo);

                            // Formatear el mensaje con la estructura correcta
                            mensajeFinal = {
                                id: data.id,
                                contenido: data.contenido,
                                usuario_id: data.usuario_id,
                                created_at: data.created_at,
                                usuario: usuarioInfo ? {
                                    email: usuarioInfo.email || 'Sin email',
                                    rol: usuarioInfo.rol || 'usuario',
                                    nombre: usuarioInfo.nombre
                                } : {
                                    email: 'Usuario no encontrado',
                                    rol: 'usuario',
                                    nombre: null
                                }
                            };
                        }

                        console.log('👤 Información final del usuario:', mensajeFinal.usuario);

                        // Notificar a todos los callbacks registrados
                        console.log(`🔔 Notificando a ${this.messageCallbacks.length} callbacks`);
                        this.messageCallbacks.forEach(cb => {
                            try {
                                cb(mensajeFinal);
                            } catch (err) {
                                console.error('Error en callback de mensaje:', err);
                            }
                        });

                    } catch (err) {
                        console.error('❌ Error inesperado:', err);

                        // Fallback de emergencia
                        const mensajeFallback: Mensaje = {
                            id: payload.new.id,
                            contenido: payload.new.contenido,
                            usuario_id: payload.new.usuario_id,
                            created_at: payload.new.created_at,
                            usuario: {
                                email: 'Error al cargar',
                                rol: 'usuario',
                                nombre: null
                            }
                        };

                        this.messageCallbacks.forEach(cb => {
                            try {
                                cb(mensajeFallback);
                            } catch (callbackErr) {
                                console.error('Error en callback fallback:', callbackErr);
                            }
                        });
                    }
                }
            )
            .subscribe((status) => {
                console.log('Estado de suscripción:', status);
                if (status === 'SUBSCRIBED') {
                    console.log('✅ Suscrito correctamente al canal de mensajes global');
                }
            });

        // Retornar función para desuscribirse
        return () => {
            console.log('🧹 Removiendo callback de mensajes');
            this.messageCallbacks = this.messageCallbacks.filter(cb => cb !== callback);
            console.log('Callbacks restantes:', this.messageCallbacks.length);

            // Si no hay más callbacks, limpiar el canal
            if (this.messageCallbacks.length === 0 && this.channel) {
                console.log('🏁 No hay más callbacks, limpiando canal');
                supabase.removeChannel(this.channel);
                this.channel = null;
                this.isSubscribed = false;
            }
        };
    }

    // ... (el resto de los métodos se mantienen igual)
    // Indicador de escritura - Enviar señal de que está escribiendo
    async enviarTypingIndicator(isTyping: boolean): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser();

            if (!user) return;

            if (!this.typingChannel) {
                this.typingChannel = supabase.channel('typing-indicators', {
                    config: {
                        presence: {
                            key: user.id,
                        },
                    },
                });

                this.typingChannel.subscribe();
            }

            if (isTyping) {
                await this.typingChannel.track({
                    typing: true,
                    usuario_id: user.id,
                    email: user.email,
                    timestamp: Date.now(),
                });

                if (this.typingTimeout !== null) {
                    clearTimeout(this.typingTimeout);
                }

                this.typingTimeout = setTimeout(() => {
                    this.enviarTypingIndicator(false);
                }, 3000) as unknown as number;
            } else {
                await this.typingChannel.track({
                    typing: false,
                    usuario_id: user.id,
                });
            }
        } catch (error) {
            console.error('Error enviando typing indicator:', error);
        }
    }

    // Suscribirse a indicadores de escritura de otros usuarios
    suscribirseATypingIndicators(callback: (typingUsers: TypingUser[]) => void) {
        const typingChannel = supabase.channel('typing-indicators', {
            config: {
                presence: {
                    key: 'typing',
                },
            },
        });

        typingChannel
            .on('presence', { event: 'sync' }, () => {
                const state = typingChannel.presenceState();
                const typingUsers: TypingUser[] = [];

                Object.values(state).forEach((presences: any) => {
                    presences.forEach((presence: any) => {
                        if (presence.typing && presence.usuario_id && presence.email) {
                            typingUsers.push({
                                usuario_id: presence.usuario_id,
                                email: presence.email,
                                timestamp: presence.timestamp || Date.now(),
                            });
                        }
                    });
                });

                callback(typingUsers);
            })
            .subscribe();

        return () => {
            typingChannel.unsubscribe();
        };
    }

    // Eliminar un mensaje (opcional)
    async eliminarMensaje(mensajeId: string): Promise<{ success: boolean; error?: string }> {
        try {
            const { error } = await supabase
                .from("mensajes")
                .delete()
                .eq('id', mensajeId);

            if (error) throw error;

            return { success: true };
        } catch (error: any) {
            console.error("Error al eliminar mensaje:", error);
            return { success: false, error: error.message };
        }
    }
}