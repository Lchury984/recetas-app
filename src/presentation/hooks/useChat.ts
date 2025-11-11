import { useState, useEffect, useCallback, useRef } from "react";
import { getChatUseCaseInstance } from "@/src/domain/useCases/chat/ChatUseCaseInstance";
import { Mensaje, TypingUser } from "@/src/domain/models/Mensaje";

export const useChat = () => {
    const [mensajes, setMensajes] = useState<Mensaje[]>([]);
    const [cargando, setCargando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [usuariosEscribiendo, setUsuariosEscribiendo] = useState<TypingUser[]>([]);

    // Usar useRef para mantener la misma instancia durante el ciclo de vida del componente
    const chatUseCaseRef = useRef(getChatUseCaseInstance());

    // Cargar mensajes históricos
    const cargarMensajes = useCallback(async () => {
        setCargando(true);
        const mensajesObtenidos = await chatUseCaseRef.current.obtenerMensajes();
        setMensajes(mensajesObtenidos);
        setCargando(false);
    }, []);

    // Enviar mensaje
    const enviarMensaje = useCallback(async (contenido: string) => {
        if (!contenido.trim()) return { success: false, error: "El mensaje está vacío" };

        setEnviando(true);
        const resultado = await chatUseCaseRef.current.enviarMensaje(contenido);
        setEnviando(false);

        return resultado;
    }, []);

    // Eliminar mensaje
    const eliminarMensaje = useCallback(async (mensajeId: string) => {
        const resultado = await chatUseCaseRef.current.eliminarMensaje(mensajeId);
        if (resultado.success) {
            setMensajes(prev => prev.filter(m => m.id !== mensajeId));
        }
        return resultado;
    }, []);

    // Enviar indicador de escritura
    const enviarTypingIndicator = useCallback(async (isTyping: boolean) => {
        await chatUseCaseRef.current.enviarTypingIndicator(isTyping);
    }, []);

    // Suscribirse a mensajes en tiempo real - SOLO UNA VEZ
    useEffect(() => {
        console.log('🎯 Iniciando suscripción a mensajes');

        let isSubscribed = true;

        const initializeChat = async () => {
            // Cargar mensajes iniciales
            await cargarMensajes();

            if (!isSubscribed) return;

            // Suscribirse a nuevos mensajes
            const desuscribirMensajes = chatUseCaseRef.current.suscribirseAMensajes((nuevoMensaje) => {
                if (!isSubscribed) return;

                console.log('💾 Guardando nuevo mensaje:', nuevoMensaje.id);
                setMensajes(prev => {
                    // Evitar duplicados
                    if (prev.some(m => m.id === nuevoMensaje.id)) {
                        console.log('⚠️ Mensaje duplicado detectado, ignorando');
                        return prev;
                    }
                    return [...prev, nuevoMensaje];
                });
            });

            // Suscribirse a indicadores de escritura
            const desuscribirTyping = chatUseCaseRef.current.suscribirseATypingIndicators((typingUsers) => {
                if (!isSubscribed) return;

                const ahora = Date.now();
                const usuariosActivos = typingUsers.filter(user =>
                    ahora - user.timestamp < 3000
                );
                setUsuariosEscribiendo(usuariosActivos);
            });

            // Limpiar suscripciones al desmontar
            return () => {
                console.log('🧹 Limpiando suscripciones del chat');
                desuscribirMensajes();
                desuscribirTyping();
            };
        };

        const cleanupPromise = initializeChat();

        return () => {
            console.log('🛑 Desmontando hook useChat');
            isSubscribed = false;
            cleanupPromise.then(cleanup => {
                if (cleanup) cleanup();
            });
        };
    }, []); // Eliminé cargarMensajes de las dependencias

    return {
        mensajes,
        cargando,
        enviando,
        usuariosEscribiendo,
        enviarMensaje,
        eliminarMensaje,
        enviarTypingIndicator,
        recargarMensajes: cargarMensajes,
    };
};