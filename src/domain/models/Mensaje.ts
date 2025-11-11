export interface Mensaje {
    id: string;
    contenido: string;
    usuario_id: string;
    created_at: string;
    // Información del usuario (join)
    usuario?: {
        email: string;
        rol: string;
        nombre?: string | null; // Añadir este campo
    };
}

// Modelo para el indicador de escritura
export interface TypingUser {
    usuario_id: string;
    email: string;
    nombre?: string | null;
    timestamp: number;
}