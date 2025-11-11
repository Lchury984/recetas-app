import * as ImagePicker from "expo-image-picker";
//import * as Camera from "expo-camera"; // Importar Camera si es necesario
import { supabase } from "@/src/data/services/supabaseClient";
import { Receta } from "../../models/Receta";

/**
 * RecipesUseCase - Caso de Uso de Recetas
 *
 * Gestiona toda la lógica de negocio de recetas:
 * - Listar recetas
 * - Buscar por ingrediente
 * - Crear, actualizar, eliminar
 * - Subir imágenes
 * - Seleccionar imagen de galería
 */

export class RecipesUseCase {
    /**
     * Obtener todas las recetas ordenadas por más recientes
     */
    async obtenerRecetas(): Promise<Receta[]> {
        const { data, error } = await supabase
            .from("recetas")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error al obtener recetas:", error);
            return [];
        }

        return data as Receta[];
    }

    /**
     * Buscar recetas que contengan un ingrediente específico
     */
    async buscarPorIngrediente(ingrediente: string): Promise<Receta[]> {
        const { data, error } = await supabase
            .from("recetas")
            .select("*")
            .contains("ingredientes", [ingrediente.toLowerCase()])
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error en búsqueda:", error);
            return [];
        }

        return data as Receta[];
    }

    /**
     * Crear nueva receta con imagen opcional
     */
    async crearReceta(
        titulo: string,
        descripcion: string,
        ingredientes: string[],
        chefId: string,
        imagenUri?: string
    ) {
        try {
            let imagenUrl: string | null = null;

            if (imagenUri) {
                imagenUrl = await this.subirImagen(imagenUri);
            }

            const { data, error } = await supabase
                .from("recetas")
                .insert({
                    titulo,
                    descripcion,
                    ingredientes,
                    chef_id: chefId,
                    imagen_url: imagenUrl,
                })
                .select()
                .single();

            if (error) throw error;

            return { success: true, receta: data };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * ✅ Actualizar receta existente (con imagen opcional)
     */
    async actualizarReceta(
        id: string,
        titulo: string,
        descripcion: string,
        ingredientes: string[],
        imagenUri?: string // ← Nuevo parámetro opcional
    ) {
        try {
            let imagenUrl: string | undefined = undefined;

            // PASO 1: Si hay nueva imagen, subirla
            if (imagenUri) {
                imagenUrl = await this.subirImagen(imagenUri);
            }

            // PASO 2: Actualizar los campos de la receta
            const { data, error } = await supabase
                .from("recetas")
                .update({
                    titulo,
                    descripcion,
                    ingredientes,
                    ...(imagenUrl && { imagen_url: imagenUrl }), // Solo actualiza la imagen si hay una nueva
                })
                .eq("id", id)
                .select()
                .single();

            if (error) throw error;

            return { success: true, receta: data };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
       * Tomar foto con la cámara
       */
    async tomarFoto(): Promise<string | null> {
        try {
            // ✅ PASO 1: Pedir permisos de cámara usando expo-image-picker
            const { status } = await ImagePicker.requestCameraPermissionsAsync();

            if (status !== "granted") {
                alert("Necesitamos permisos para acceder a tu cámara");
                return null;
            }

            // ✅ PASO 2: Abrir cámara
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.8,
            });

            // ✅ PASO 3: Retornar la URI si el usuario tomó una foto
            if (!result.canceled) {
                return result.assets[0].uri;
            }

            return null;
        } catch (error) {
            console.error("Error al tomar foto:", error);
            return null;
        }
    }



    /**
     * Eliminar receta
     */
    async eliminarReceta(id: string) {
        try {
            const { error } = await supabase.from("recetas").delete().eq("id", id);
            if (error) throw error;
            return { success: true };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Subir imagen al Storage de Supabase
     */
    private async subirImagen(uri: string): Promise<string> {
        try {
            console.log("📤 Subiendo imagen desde:", uri);

            // ✅ SOLUCIÓN PARA REACT NATIVE - Usar FormData en lugar de blob
            const formData = new FormData();

            // Obtener el nombre del archivo desde la URI
            const fileName = uri.split('/').pop();
            const fileType = 'image/jpeg';

            // ✅ Agregar archivo al FormData
            formData.append('file', {
                uri: uri,
                name: fileName || `receta_${Date.now()}.jpg`,
                type: fileType,
            } as any);

            // ✅ Generar nombre único para el archivo
            const uniqueFileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;

            console.log("🔄 Subiendo a Supabase Storage...");

            // ✅ Subir usando FormData
            const { data, error } = await supabase.storage
                .from("recetas-fotos")
                .upload(uniqueFileName, formData, {
                    contentType: fileType,
                    cacheControl: '3600',
                    upsert: false,
                });

            if (error) {
                console.error("❌ Error subiendo imagen:", error);
                throw error;
            }

            console.log("✅ Imagen subida:", data);

            // ✅ Obtener URL pública
            const { data: { publicUrl } } = supabase.storage
                .from("recetas-fotos")
                .getPublicUrl(data.path);

            console.log("🔗 URL pública:", publicUrl);

            return publicUrl;
        } catch (error) {
            console.error("💥 Error al subir imagen:", error);
            throw error;
        }
    }

    /**
     * Seleccionar imagen de la galería
     */
    async seleccionarImagen(): Promise<string | null> {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (status !== "granted") {
                alert("Necesitamos permisos para acceder a tus fotos");
                return null;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: "images",
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.8,
            });

            if (!result.canceled) {
                return result.assets[0].uri;
            }

            return null;
        } catch (error) {
            console.error("Error al seleccionar imagen:", error);
            return null;
        }
    }
}
