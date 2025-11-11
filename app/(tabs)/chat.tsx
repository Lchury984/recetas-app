import React, { useState, useRef, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    FlatList,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    ActivityIndicator,
    Image,
    StatusBar,
} from "react-native";
import { useChat } from "@/src/presentation/hooks/useChat";
import { useAuth } from "@/src/presentation/hooks/useAuth";
import { Mensaje } from "@/src/domain/models/Mensaje";
import { Ionicons } from "@expo/vector-icons";

export default function ChatScreen() {
    const { mensajes, cargando, enviando, usuariosEscribiendo, enviarMensaje, enviarTypingIndicator } = useChat();
    const { usuario } = useAuth();
    const [textoMensaje, setTextoMensaje] = useState("");
    const flatListRef = useRef<FlatList>(null);
    const typingTimeoutRef = useRef<number | null>(null);

    // Auto-scroll al final cuando llegan nuevos mensajes
    useEffect(() => {
        if (mensajes.length > 0) {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
        }
    }, [mensajes]);

    // Manejar cambio de texto para el indicador de escritura
    const handleTextChange = (text: string) => {
        setTextoMensaje(text);

        // Enviar señal de que está escribiendo
        enviarTypingIndicator(true);

        // Limpiar timeout anterior
        if (typingTimeoutRef.current !== null) {
            clearTimeout(typingTimeoutRef.current);
        }

        // Configurar timeout para dejar de enviar la señal después de 1 segundo sin escribir
        typingTimeoutRef.current = setTimeout(() => {
            enviarTypingIndicator(false);
        }, 1000) as unknown as number;
    };

    const handleEnviar = async () => {
        if (!textoMensaje.trim() || enviando) return;

        const mensaje = textoMensaje;
        setTextoMensaje(""); // Limpiar input inmediatamente

        // Limpiar timeout de escritura
        if (typingTimeoutRef.current !== null) {
            clearTimeout(typingTimeoutRef.current);
        }
        enviarTypingIndicator(false);

        const resultado = await enviarMensaje(mensaje);

        if (!resultado.success) {
            alert("Error: " + resultado.error);
            setTextoMensaje(mensaje); // Restaurar mensaje si falló
        }
    };

    // Limpiar timeouts al desmontar el componente
    useEffect(() => {
        return () => {
            if (typingTimeoutRef.current !== null) {
                clearTimeout(typingTimeoutRef.current);
            }
        };
    }, []);

    // Obtener texto del indicador de escritura
    const getTypingIndicatorText = () => {
        if (usuariosEscribiendo.length === 0) return null;

        const usuarios = usuariosEscribiendo
            .filter(user => user.usuario_id !== usuario?.id) // Excluir al usuario actual
            .map(user => user.nombre || user.email.split('@')[0]); // Priorizar nombre sobre email

        if (usuarios.length === 0) return null;

        if (usuarios.length === 1) {
            return `${usuarios[0]} está escribiendo...`;
        } else if (usuarios.length === 2) {
            return `${usuarios[0]} y ${usuarios[1]} están escribiendo...`;
        } else {
            return `${usuarios[0]} y ${usuarios.length - 1} más están escribiendo...`;
        }
    };

    // Obtener avatar o iniciales del usuario
    const obtenerAvatar = (mensaje: Mensaje) => {
        const nombre = mensaje.usuario?.nombre;
        const email = mensaje.usuario?.email;

        if (nombre) {
            return nombre.charAt(0).toUpperCase();
        }
        if (email) {
            return email.charAt(0).toUpperCase();
        }
        return "?";
    };

    // Obtener color para el avatar basado en el ID del usuario
    const obtenerColorAvatar = (usuarioId: string) => {
        const colors = [
            '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
            '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
        ];
        const index = usuarioId.charCodeAt(0) % colors.length;
        return colors[index];
    };

    const renderMensaje = ({ item, index }: { item: Mensaje; index: number }) => {
        const esMio = item.usuario_id === usuario?.id;
        const mensajeAnterior = index > 0 ? mensajes[index - 1] : null;
        const mismoUsuarioAnterior = mensajeAnterior?.usuario_id === item.usuario_id;
        const mismoDia = mensajeAnterior ?
            new Date(item.created_at).toDateString() === new Date(mensajeAnterior.created_at).toDateString() :
            false;

        // Mostrar header si es el primer mensaje del día o del usuario
        const mostrarHeader = !mismoUsuarioAnterior || !mismoDia;

        // Obtener el nombre para mostrar
        const obtenerNombreParaMostrar = () => {
            if (item.usuario?.nombre) {
                return item.usuario.nombre;
            }
            if (item.usuario?.email) {
                return item.usuario.email.split('@')[0];
            }
            return "Usuario";
        };

        const nombreParaMostrar = obtenerNombreParaMostrar();

        return (
            <View>
                {/* Separador de fecha */}
                {mostrarHeader && (
                    <View style={styles.fechaSeparator}>
                        <Text style={styles.fechaTexto}>
                            {new Date(item.created_at).toLocaleDateString('es-ES', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                            })}
                        </Text>
                    </View>
                )}

                {/* Avatar y información de usuario para mensajes de otros */}
                {!esMio && mostrarHeader && (
                    <View style={styles.usuarioHeader}>
                        <View style={[styles.avatar, { backgroundColor: obtenerColorAvatar(item.usuario_id) }]}>
                            <Text style={styles.avatarTexto}>{obtenerAvatar(item)}</Text>
                        </View>
                        <View style={styles.usuarioInfo}>
                            <Text style={styles.nombreUsuario}>{nombreParaMostrar}</Text>
                            {item.usuario?.rol === 'chef' && (
                                <View style={styles.chefBadge}>
                                    <Ionicons name="restaurant" size={12} color="#FFF" />
                                    <Text style={styles.chefTexto}>Chef</Text>
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* Burbuja de mensaje */}
                <View style={[
                    styles.mensajeRow,
                    esMio ? styles.mensajeRowMio : styles.mensajeRowOtro
                ]}>
                    {/* Avatar para mensajes de otros (solo si no hay header) */}
                    {!esMio && !mostrarHeader && (
                        <View style={styles.avatarPequeño}>
                            <View style={[styles.avatar, styles.avatarMini, { backgroundColor: obtenerColorAvatar(item.usuario_id) }]}>
                                <Text style={styles.avatarTexto}>{obtenerAvatar(item)}</Text>
                            </View>
                        </View>
                    )}

                    <View style={[
                        styles.mensajeContainer,
                        esMio ? styles.mensajeMio : styles.mensajeOtro,
                        !esMio && !mostrarHeader && styles.mensajeConAvatar
                    ]}>
                        <Text style={[
                            styles.contenidoMensaje,
                            esMio && styles.contenidoMensajeMio
                        ]}>
                            {item.contenido}
                        </Text>

                        <View style={styles.pieMensaje}>
                            <Text style={[
                                styles.horaMensaje,
                                esMio && styles.horaMensajeMio
                            ]}>
                                {new Date(item.created_at).toLocaleTimeString('es-ES', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })}
                            </Text>

                            {/* Indicador de estado de envío */}
                            {esMio && (
                                <Ionicons
                                    name="checkmark-done"
                                    size={12}
                                    color={enviando ? "#CCC" : "#4CD964"}
                                    style={styles.estadoEnvio}
                                />
                            )}
                        </View>
                    </View>

                    {/* Espacio para alineación de mensajes propios */}
                    {esMio && <View style={styles.avatarPequeño} />}
                </View>
            </View>
        );
    };

    const typingIndicatorText = getTypingIndicatorText();

    if (cargando) {
        return (
            <View style={styles.centrado}>
                <ActivityIndicator size="large" color="#007AFF" />
                <Text style={styles.textoCargando}>Cargando mensajes...</Text>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
        >
            <StatusBar barStyle="dark-content" backgroundColor="#F8F9FA" />

            {/* Header del Chat */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Chat</Text>
                <Text style={styles.headerSubtitle}>
                    {mensajes.length} mensaje{mensajes.length !== 1 ? 's' : ''}
                </Text>
            </View>

            {/* Lista de mensajes */}
            <FlatList
                ref={flatListRef}
                data={mensajes}
                renderItem={renderMensaje}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContainer}
                onContentSizeChange={() => {
                    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
                }}
                showsVerticalScrollIndicator={false}
                ListFooterComponent={
                    typingIndicatorText ? (
                        <View style={styles.typingIndicatorContainer}>
                            <ActivityIndicator size="small" color="#007AFF" />
                            <Text style={styles.typingIndicatorText}>
                                {typingIndicatorText}
                            </Text>
                        </View>
                    ) : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Ionicons name="chatbubble-outline" size={64} color="#CCC" />
                        <Text style={styles.emptyText}>No hay mensajes aún</Text>
                        <Text style={styles.emptySubtext}>Sé el primero en saludar 👋</Text>
                    </View>
                }
            />

            {/* Área de entrada de texto */}
            <View style={styles.inputContainer}>
                <View style={styles.inputWrapper}>
                    <TextInput
                        style={styles.input}
                        value={textoMensaje}
                        onChangeText={handleTextChange}
                        placeholder="Escribe un mensaje..."
                        placeholderTextColor="#999"
                        multiline
                        maxLength={500}
                    />
                    <View style={styles.contadorCaracteres}>
                        <Text style={styles.contadorTexto}>
                            {textoMensaje.length}/500
                        </Text>
                    </View>
                </View>

                <TouchableOpacity
                    style={[
                        styles.botonEnviar,
                        (!textoMensaje.trim() || enviando) && styles.botonDeshabilitado,
                    ]}
                    onPress={handleEnviar}
                    disabled={!textoMensaje.trim() || enviando}
                >
                    {enviando ? (
                        <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                        <Ionicons name="send" size={20} color="#FFF" />
                    )}
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F8F9FA",
    },
    centrado: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#F8F9FA",
    },
    textoCargando: {
        marginTop: 10,
        fontSize: 16,
        color: "#666",
    },
    header: {
        backgroundColor: "#FFF",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#E9ECEF",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
        elevation: 2,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "bold",
        color: "#1A1A1A",
    },
    headerSubtitle: {
        fontSize: 14,
        color: "#666",
        marginTop: 2,
    },
    listContainer: {
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    fechaSeparator: {
        alignItems: "center",
        marginVertical: 16,
    },
    fechaTexto: {
        backgroundColor: "#E9ECEF",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        fontSize: 12,
        color: "#666",
        fontWeight: "500",
    },
    usuarioHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
        marginLeft: 8,
    },
    avatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 8,
    },
    avatarMini: {
        width: 24,
        height: 24,
        borderRadius: 12,
    },
    avatarTexto: {
        color: "#FFF",
        fontWeight: "bold",
        fontSize: 14,
    },
    avatarPequeño: {
        width: 24,
        marginHorizontal: 4,
    },
    usuarioInfo: {
        flexDirection: "row",
        alignItems: "center",
    },
    nombreUsuario: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1A1A1A",
        marginRight: 8,
    },
    chefBadge: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FF6B35",
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 8,
    },
    chefTexto: {
        color: "#FFF",
        fontSize: 10,
        fontWeight: "bold",
        marginLeft: 2,
    },
    mensajeRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        marginBottom: 4,
    },
    mensajeRowMio: {
        justifyContent: "flex-end",
    },
    mensajeRowOtro: {
        justifyContent: "flex-start",
    },
    mensajeContainer: {
        maxWidth: "75%",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 20,
        marginBottom: 2,
    },
    mensajeMio: {
        backgroundColor: "#007AFF",
        borderBottomRightRadius: 6,
    },
    mensajeOtro: {
        backgroundColor: "#FFF",
        borderBottomLeftRadius: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 1,
    },
    mensajeConAvatar: {
        marginLeft: 0,
    },
    contenidoMensaje: {
        fontSize: 16,
        color: "#1A1A1A",
        lineHeight: 20,
    },
    contenidoMensajeMio: {
        color: "#FFF",
    },
    pieMensaje: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 4,
    },
    horaMensaje: {
        fontSize: 11,
        color: "#999",
    },
    horaMensajeMio: {
        color: "rgba(255, 255, 255, 0.7)",
    },
    estadoEnvio: {
        marginLeft: 4,
    },
    typingIndicatorContainer: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        marginBottom: 8,
    },
    typingIndicatorText: {
        fontSize: 14,
        color: "#666",
        fontStyle: "italic",
        marginLeft: 8,
    },
    emptyContainer: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 60,
    },
    emptyText: {
        fontSize: 18,
        color: "#666",
        marginTop: 16,
        fontWeight: "500",
    },
    emptySubtext: {
        fontSize: 14,
        color: "#999",
        marginTop: 4,
    },
    inputContainer: {
        flexDirection: "row",
        alignItems: "flex-end",
        padding: 12,
        backgroundColor: "#FFF",
        borderTopWidth: 1,
        borderTopColor: "#E9ECEF",
    },
    inputWrapper: {
        flex: 1,
        position: "relative",
    },
    input: {
        minHeight: 40,
        maxHeight: 100,
        paddingHorizontal: 16,
        paddingVertical: 10,
        paddingBottom: 20,
        backgroundColor: "#F8F9FA",
        borderRadius: 20,
        fontSize: 16,
        color: "#1A1A1A",
        borderWidth: 1,
        borderColor: "#E9ECEF",
    },
    contadorCaracteres: {
        position: "absolute",
        bottom: 6,
        right: 12,
    },
    contadorTexto: {
        fontSize: 10,
        color: "#999",
    },
    botonEnviar: {
        width: 40,
        height: 40,
        marginLeft: 8,
        backgroundColor: "#007AFF",
        borderRadius: 20,
        justifyContent: "center",
        alignItems: "center",
    },
    botonDeshabilitado: {
        backgroundColor: "#CCC",
    },
});