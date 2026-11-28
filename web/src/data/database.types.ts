export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      auditoria: {
        Row: {
          accion: string
          actor: string
          creado_en: string
          detalle: string
          id: number
        }
        Insert: {
          accion: string
          actor: string
          creado_en?: string
          detalle: string
          id?: never
        }
        Update: {
          accion?: string
          actor?: string
          creado_en?: string
          detalle?: string
          id?: never
        }
        Relationships: []
      }
      comandas: {
        Row: {
          area: string
          estado: string
          id: number
          pedido_id: number
          received_at: string
          updated_at: string
        }
        Insert: {
          area: string
          estado: string
          id?: never
          pedido_id: number
          received_at?: string
          updated_at?: string
        }
        Update: {
          area?: string
          estado?: string
          id?: never
          pedido_id?: number
          received_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comandas_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      compras: {
        Row: {
          creado_en: string
          estado: string
          id: number
          motivo: string
          recibido_en: string | null
          recomendacion_id: number | null
        }
        Insert: {
          creado_en?: string
          estado: string
          id?: never
          motivo: string
          recibido_en?: string | null
          recomendacion_id?: number | null
        }
        Update: {
          creado_en?: string
          estado?: string
          id?: never
          motivo?: string
          recibido_en?: string | null
          recomendacion_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "compras_recomendacion_id_fkey"
            columns: ["recomendacion_id"]
            isOneToOne: true
            referencedRelation: "recomendaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracion: {
        Row: {
          id: number
          jornada: string
          piloto_medido_en: string | null
          piloto_segundos: number | null
          siguiente_pedido: number
          zona: string
        }
        Insert: {
          id: number
          jornada: string
          piloto_medido_en?: string | null
          piloto_segundos?: number | null
          siguiente_pedido: number
          zona?: string
        }
        Update: {
          id?: number
          jornada?: string
          piloto_medido_en?: string | null
          piloto_segundos?: number | null
          siguiente_pedido?: number
          zona?: string
        }
        Relationships: []
      }
      conteos: {
        Row: {
          costo_unitario: number
          creado_en: string
          diferencia: number | null
          estado: string
          fisico: number
          id: number
          insumo_id: string
          jornada: string
          teorico: number
        }
        Insert: {
          costo_unitario: number
          creado_en?: string
          diferencia?: number | null
          estado?: string
          fisico: number
          id?: never
          insumo_id: string
          jornada: string
          teorico: number
        }
        Update: {
          costo_unitario?: number
          creado_en?: string
          diferencia?: number | null
          estado?: string
          fisico?: number
          id?: never
          insumo_id?: string
          jornada?: string
          teorico?: number
        }
        Relationships: [
          {
            foreignKeyName: "conteos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      historial_precios: {
        Row: {
          costo_unitario: number
          fecha: string
          id: string
          insumo_id: string
          nota: string
          origen: string
          proveedor_id: string
          registrado_en: string | null
        }
        Insert: {
          costo_unitario: number
          fecha: string
          id: string
          insumo_id: string
          nota?: string
          origen: string
          proveedor_id: string
          registrado_en?: string | null
        }
        Update: {
          costo_unitario?: number
          fecha?: string
          id?: string
          insumo_id?: string
          nota?: string
          origen?: string
          proveedor_id?: string
          registrado_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historial_precios_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historial_precios_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
        ]
      }
      historial_precios_venta: {
        Row: {
          anterior: number
          costo_exacto: number | null
          creado_en: string
          id: number
          nuevo: number
          producto_id: string
          recomendacion_id: number
        }
        Insert: {
          anterior: number
          costo_exacto?: number | null
          creado_en?: string
          id?: never
          nuevo: number
          producto_id: string
          recomendacion_id: number
        }
        Update: {
          anterior?: number
          costo_exacto?: number | null
          creado_en?: string
          id?: never
          nuevo?: number
          producto_id?: string
          recomendacion_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "historial_precios_venta_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historial_precios_venta_recomendacion_id_fkey"
            columns: ["recomendacion_id"]
            isOneToOne: true
            referencedRelation: "recomendaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      insumos: {
        Row: {
          costo_base: number
          costo_unitario: number
          id: string
          minimo: number
          nombre: string
          proveedor_id: string
          stock: number
          stock_inicial: number
          unidad: string
        }
        Insert: {
          costo_base: number
          costo_unitario: number
          id: string
          minimo: number
          nombre: string
          proveedor_id: string
          stock: number
          stock_inicial: number
          unidad: string
        }
        Update: {
          costo_base?: number
          costo_unitario?: number
          id?: string
          minimo?: number
          nombre?: string
          proveedor_id?: string
          stock?: number
          stock_inicial?: number
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "insumos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
        ]
      }
      lineas_compra: {
        Row: {
          cantidad: number
          compra_id: number
          costo_unitario: number
          insumo_id: string
        }
        Insert: {
          cantidad: number
          compra_id: number
          costo_unitario: number
          insumo_id: string
        }
        Update: {
          cantidad?: number
          compra_id?: number
          costo_unitario?: number
          insumo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lineas_compra_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineas_compra_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      lineas_pedido: {
        Row: {
          cantidad: number
          costo: number
          pedido_id: number
          precio: number
          producto_id: string
        }
        Insert: {
          cantidad: number
          costo: number
          pedido_id: number
          precio: number
          producto_id: string
        }
        Update: {
          cantidad?: number
          costo?: number
          pedido_id?: number
          precio?: number
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lineas_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineas_pedido_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      mermas: {
        Row: {
          cantidad: number
          costo: number
          fecha: string
          historico: boolean
          id: string
          insumo_id: string
          motivo: string
          registrado_en: string | null
        }
        Insert: {
          cantidad: number
          costo: number
          fecha: string
          historico: boolean
          id: string
          insumo_id: string
          motivo: string
          registrado_en?: string | null
        }
        Update: {
          cantidad?: number
          costo?: number
          fecha?: string
          historico?: boolean
          id?: string
          insumo_id?: string
          motivo?: string
          registrado_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mermas_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos: {
        Row: {
          cantidad: number
          creado_en: string
          id: number
          insumo_id: string
          referencia: string
          tipo: string
        }
        Insert: {
          cantidad: number
          creado_en?: string
          id?: never
          insumo_id: string
          referencia: string
          tipo: string
        }
        Update: {
          cantidad?: number
          creado_en?: string
          id?: never
          insumo_id?: string
          referencia?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          clave: string
          cobrado: boolean
          consumo: Json
          costo: number
          creado_en: string
          estado: string
          historico: boolean
          huella: Json
          id: number
          jornada: string
          mesa: number | null
          metodo: string | null
          modalidad: string
          motivo_cancelacion: string | null
          numero_jornada: number
          total: number
        }
        Insert: {
          clave: string
          cobrado?: boolean
          consumo: Json
          costo: number
          creado_en?: string
          estado: string
          historico?: boolean
          huella: Json
          id: number
          jornada: string
          mesa?: number | null
          metodo?: string | null
          modalidad: string
          motivo_cancelacion?: string | null
          numero_jornada?: number
          total: number
        }
        Update: {
          clave?: string
          cobrado?: boolean
          consumo?: Json
          costo?: number
          creado_en?: string
          estado?: string
          historico?: boolean
          huella?: Json
          id?: number
          jornada?: string
          mesa?: number | null
          metodo?: string | null
          modalidad?: string
          motivo_cancelacion?: string | null
          numero_jornada?: number
          total?: number
        }
        Relationships: []
      }
      personal: {
        Row: {
          rol: string
          user_id: string
        }
        Insert: {
          rol: string
          user_id: string
        }
        Update: {
          rol?: string
          user_id?: string
        }
        Relationships: []
      }
      productos: {
        Row: {
          area: string
          arte: string
          descripcion: string
          id: string
          nombre: string
          precio: number
        }
        Insert: {
          area: string
          arte: string
          descripcion: string
          id: string
          nombre: string
          precio: number
        }
        Update: {
          area?: string
          arte?: string
          descripcion?: string
          id?: string
          nombre?: string
          precio?: number
        }
        Relationships: []
      }
      proveedores: {
        Row: {
          id: string
          nombre: string
        }
        Insert: {
          id: string
          nombre: string
        }
        Update: {
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      recetas: {
        Row: {
          cantidad: number
          insumo_id: string
          producto_id: string
        }
        Insert: {
          cantidad: number
          insumo_id: string
          producto_id: string
        }
        Update: {
          cantidad?: number
          insumo_id?: string
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recetas_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recetas_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      recomendaciones: {
        Row: {
          creado_en: string
          datos: Json
          estado: string
          id: number
          jornada: string
          motivo_revision: string | null
          tipo: string
        }
        Insert: {
          creado_en?: string
          datos: Json
          estado: string
          id?: never
          jornada: string
          motivo_revision?: string | null
          tipo: string
        }
        Update: {
          creado_en?: string
          datos?: Json
          estado?: string
          id?: never
          jornada?: string
          motivo_revision?: string | null
          tipo?: string
        }
        Relationships: []
      }
      sincronizacion: {
        Row: {
          id: number
          version: number
        }
        Insert: {
          id: number
          version: number
        }
        Update: {
          id?: number
          version?: number
        }
        Relationships: []
      }
      supuestos: {
        Row: {
          cambiado_en: string
          clave: string
          justificacion: string
          maximo: number
          minimo: number
          origen: string
          unidad: string
          valor: number
          valor_inicial: number
        }
        Insert: {
          cambiado_en?: string
          clave: string
          justificacion: string
          maximo: number
          minimo: number
          origen: string
          unidad: string
          valor: number
          valor_inicial: number
        }
        Update: {
          cambiado_en?: string
          clave?: string
          justificacion?: string
          maximo?: number
          minimo?: number
          origen?: string
          unidad?: string
          valor?: number
          valor_inicial?: number
        }
        Relationships: []
      }
      uso_copiloto: {
        Row: {
          costo_usd: number | null
          creado_en: string
          finalizado_en: string | null
          id: string
          intentos: Json
          latencia_ms: number | null
          modelo: string | null
          tokens_entrada: number | null
          tokens_salida: number | null
          usuario: string
          validacion: string
        }
        Insert: {
          costo_usd?: number | null
          creado_en?: string
          finalizado_en?: string | null
          id?: string
          intentos?: Json
          latencia_ms?: number | null
          modelo?: string | null
          tokens_entrada?: number | null
          tokens_salida?: number | null
          usuario: string
          validacion?: string
        }
        Update: {
          costo_usd?: number | null
          creado_en?: string
          finalizado_en?: string | null
          id?: string
          intentos?: Json
          latencia_ms?: number | null
          modelo?: string | null
          tokens_entrada?: number | null
          tokens_salida?: number | null
          usuario?: string
          validacion?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aplicar_alza_demo: { Args: { payload: Json }; Returns: Json }
      avanzar_comanda: { Args: { payload: Json }; Returns: Json }
      cambiar_precio: { Args: { payload: Json }; Returns: Json }
      cambiar_precio_venta: { Args: { payload: Json }; Returns: Json }
      cancelar: { Args: { payload: Json }; Returns: Json }
      cargar_pedidos_demo: { Args: { payload: Json }; Returns: Json }
      cerrar_jornada: { Args: { payload: Json }; Returns: Json }
      cobrar: { Args: { payload: Json }; Returns: Json }
      cotizar_pedido: { Args: { payload: Json }; Returns: Json }
      crear_compra: { Args: { payload: Json }; Returns: Json }
      crear_pedido: { Args: { payload: Json }; Returns: Json }
      editar_supuesto: { Args: { payload: Json }; Returns: Json }
      entregar: { Args: { payload: Json }; Returns: Json }
      finalizar_consulta_copiloto: { Args: { payload: Json }; Returns: Json }
      guardar_recomendacion: { Args: { payload: Json }; Returns: Json }
      obtener_estado: { Args: never; Returns: Json }
      recibir_compra: { Args: { payload: Json }; Returns: Json }
      registrar_conteo: { Args: { payload: Json }; Returns: Json }
      registrar_merma: { Args: { payload: Json }; Returns: Json }
      registrar_tiempo_pedido: { Args: { payload: Json }; Returns: Json }
      reservar_consulta_copiloto: { Args: never; Returns: Json }
      restaurar_escenario: { Args: { payload: Json }; Returns: Json }
      revisar_recomendacion: { Args: { payload: Json }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
