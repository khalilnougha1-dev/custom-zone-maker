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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activation_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          device_id: string | null
          duration_days: number
          id: string
          is_permanent: boolean
          is_used: boolean
          notes: string | null
          used_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          device_id?: string | null
          duration_days?: number
          id?: string
          is_permanent?: boolean
          is_used?: boolean
          notes?: string | null
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          device_id?: string | null
          duration_days?: number
          id?: string
          is_permanent?: boolean
          is_used?: boolean
          notes?: string | null
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          auto_print: boolean | null
          business_name: string | null
          currency: string | null
          enable_discount: boolean | null
          enable_multi_price: boolean | null
          enable_vat_purchases: boolean | null
          enable_vat_sales: boolean | null
          first_day_of_week: string | null
          language: string | null
          number_products_in_list: boolean | null
          print_language: string | null
          print_margin: number | null
          print_partial_total: boolean | null
          printer_type: string | null
          receipt_footer: string | null
          round_prices: boolean | null
          semi_wholesale_discount_pct: number | null
          show_product_images: boolean | null
          updated_at: string
          user_id: string
          vat_purchases_rate: number | null
          vat_sales_rate: number | null
          wholesale_discount_pct: number | null
        }
        ComputedFields: never
        Insert: {
          auto_print?: boolean | null
          business_name?: string | null
          currency?: string | null
          enable_discount?: boolean | null
          enable_multi_price?: boolean | null
          enable_vat_purchases?: boolean | null
          enable_vat_sales?: boolean | null
          first_day_of_week?: string | null
          language?: string | null
          number_products_in_list?: boolean | null
          print_language?: string | null
          print_margin?: number | null
          print_partial_total?: boolean | null
          printer_type?: string | null
          receipt_footer?: string | null
          round_prices?: boolean | null
          semi_wholesale_discount_pct?: number | null
          show_product_images?: boolean | null
          updated_at?: string
          user_id: string
          vat_purchases_rate?: number | null
          vat_sales_rate?: number | null
          wholesale_discount_pct?: number | null
        }
        Update: {
          auto_print?: boolean | null
          business_name?: string | null
          currency?: string | null
          enable_discount?: boolean | null
          enable_multi_price?: boolean | null
          enable_vat_purchases?: boolean | null
          enable_vat_sales?: boolean | null
          first_day_of_week?: string | null
          language?: string | null
          number_products_in_list?: boolean | null
          print_language?: string | null
          print_margin?: number | null
          print_partial_total?: boolean | null
          printer_type?: string | null
          receipt_footer?: string | null
          round_prices?: boolean | null
          semi_wholesale_discount_pct?: number | null
          show_product_images?: boolean | null
          updated_at?: string
          user_id?: string
          vat_purchases_rate?: number | null
          vat_sales_rate?: number | null
          wholesale_discount_pct?: number | null
        }
        Relationships: []
      }
      cash_movements: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          reference_id: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          notes?: string | null
          reference_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          reference_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      cash_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string | null
          id: string
          reference_id: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          balance: number | null
          created_at: string
          email: string | null
          id: string
          initial_debt: number | null
          is_inactive: boolean
          name: string
          notes: string | null
          phone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          balance?: number | null
          created_at?: string
          email?: string | null
          id?: string
          initial_debt?: number | null
          is_inactive?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          balance?: number | null
          created_at?: string
          email?: string | null
          id?: string
          initial_debt?: number | null
          is_inactive?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category: string | null
          created_at: string
          description: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string | null
          created_at?: string
          description: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string
          description?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      offline_access_codes: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string | null
          device_id: string
          expires_at: string
          id: string
          redeemed_at: string | null
          revoked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          created_by?: string | null
          device_id: string
          expires_at: string
          id?: string
          redeemed_at?: string | null
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string | null
          device_id?: string
          expires_at?: string
          id?: string
          redeemed_at?: string | null
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      product_packages: {
        Row: {
          apply_unit_price: boolean
          barcode: string | null
          cost_price: number
          created_at: string
          id: string
          image_url: string | null
          is_inactive: boolean
          name: string
          notes: string | null
          product_id: string
          retail_price: number
          units_count: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apply_unit_price?: boolean
          barcode?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          image_url?: string | null
          is_inactive?: boolean
          name: string
          notes?: string | null
          product_id: string
          retail_price?: number
          units_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          apply_unit_price?: boolean
          barcode?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          image_url?: string | null
          is_inactive?: boolean
          name?: string
          notes?: string | null
          product_id?: string
          retail_price?: number
          units_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_packages_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          category_id: string | null
          cost_price: number
          created_at: string
          id: string
          image_url: string | null
          is_inactive: boolean
          is_tracked: boolean | null
          min_stock: number | null
          name: string
          notes: string | null
          reference: string | null
          retail_price: number
          sale_mode: string
          semi_wholesale_price: number | null
          stock_quantity: number
          unit: string | null
          updated_at: string
          user_id: string
          wholesale_price: number | null
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          category_id?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          image_url?: string | null
          is_inactive?: boolean
          is_tracked?: boolean | null
          min_stock?: number | null
          name: string
          notes?: string | null
          reference?: string | null
          retail_price?: number
          sale_mode?: string
          semi_wholesale_price?: number | null
          stock_quantity?: number
          unit?: string | null
          updated_at?: string
          user_id: string
          wholesale_price?: number | null
        }
        Update: {
          barcode?: string | null
          category_id?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          image_url?: string | null
          is_inactive?: boolean
          is_tracked?: boolean | null
          min_stock?: number | null
          name?: string
          notes?: string | null
          reference?: string | null
          retail_price?: number
          sale_mode?: string
          semi_wholesale_price?: number | null
          stock_quantity?: number
          unit?: string | null
          updated_at?: string
          user_id?: string
          wholesale_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banned_at: string | null
          business_name: string | null
          created_at: string
          full_name: string | null
          id: string
          is_active: boolean
          is_banned: boolean
          phone: string | null
          preferred_language: string | null
          subscription_expires_at: string | null
          subscription_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banned_at?: string | null
          business_name?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          is_active?: boolean
          is_banned?: boolean
          phone?: string | null
          preferred_language?: string | null
          subscription_expires_at?: string | null
          subscription_status?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          banned_at?: string | null
          business_name?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          is_banned?: boolean
          phone?: string | null
          preferred_language?: string | null
          subscription_expires_at?: string | null
          subscription_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_items: {
        Row: {
          id: string
          package_id: string | null
          package_name: string | null
          package_qty: number | null
          package_units_count: number | null
          product_id: string | null
          product_name: string
          purchase_id: string
          quantity: number
          total: number
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          package_id?: string | null
          package_name?: string | null
          package_qty?: number | null
          package_units_count?: number | null
          product_id?: string | null
          product_name: string
          purchase_id: string
          quantity: number
          total: number
          unit_cost: number
        }
        Update: {
          id?: string
          package_id?: string | null
          package_name?: string | null
          package_qty?: number | null
          package_units_count?: number | null
          product_id?: string | null
          product_name?: string
          purchase_id?: string
          quantity?: number
          total?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          created_at: string
          id: string
          invoice_number: string | null
          notes: string | null
          paid: number | null
          subtotal: number
          supplier_id: string | null
          tax: number | null
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invoice_number?: string | null
          notes?: string | null
          paid?: number | null
          subtotal?: number
          supplier_id?: string | null
          tax?: number | null
          total?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invoice_number?: string | null
          notes?: string | null
          paid?: number | null
          subtotal?: number
          supplier_id?: string | null
          tax?: number | null
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          cost_price: number | null
          discount: number | null
          id: string
          package_id: string | null
          package_name: string | null
          package_qty: number | null
          package_units_count: number | null
          product_id: string | null
          product_name: string
          quantity: number
          sale_id: string
          total: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          cost_price?: number | null
          discount?: number | null
          id?: string
          package_id?: string | null
          package_name?: string | null
          package_qty?: number | null
          package_units_count?: number | null
          product_id?: string | null
          product_name: string
          quantity: number
          sale_id: string
          total: number
          unit_price: number
        }
        Update: {
          cost_price?: number | null
          discount?: number | null
          id?: string
          package_id?: string | null
          package_name?: string | null
          package_qty?: number | null
          package_units_count?: number | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          sale_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          created_at: string
          customer_id: string | null
          discount: number | null
          id: string
          invoice_number: string | null
          notes: string | null
          paid: number | null
          payment_method: string | null
          subtotal: number
          tax: number | null
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          discount?: number | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          paid?: number | null
          payment_method?: string | null
          subtotal?: number
          tax?: number | null
          total?: number
          user_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          discount?: number | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          paid?: number | null
          payment_method?: string | null
          subtotal?: number
          tax?: number | null
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          movement_type: string
          notes: string | null
          product_id: string
          product_name: string
          quantity_change: number
          reference_id: string | null
          reference_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          movement_type: string
          notes?: string | null
          product_id: string
          product_name: string
          quantity_change: number
          reference_id?: string | null
          reference_type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          movement_type?: string
          notes?: string | null
          product_id?: string
          product_name?: string
          quantity_change?: number
          reference_id?: string | null
          reference_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscription_audit_log: {
        Row: {
          action: string
          changed_by: string
          created_at: string
          id: string
          new_value: Json | null
          notes: string | null
          old_value: Json | null
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by: string
          created_at?: string
          id?: string
          new_value?: Json | null
          notes?: string | null
          old_value?: Json | null
          target_user_id: string
        }
        Update: {
          action?: string
          changed_by?: string
          created_at?: string
          id?: string
          new_value?: Json | null
          notes?: string | null
          old_value?: Json | null
          target_user_id?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          address: string | null
          balance: number | null
          created_at: string
          email: string | null
          id: string
          initial_debt: number | null
          is_inactive: boolean
          name: string
          notes: string | null
          phone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          balance?: number | null
          created_at?: string
          email?: string | null
          id?: string
          initial_debt?: number | null
          is_inactive?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          balance?: number | null
          created_at?: string
          email?: string | null
          id?: string
          initial_debt?: number | null
          is_inactive?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          user_id?: string
        }
        Relationships: []
      }
      truck_distributions: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string | null
          delivery_date: string | null
          id: string
          notes: string | null
          owner_id: string
          paid: number
          product_id: string | null
          product_name: string
          quantity: number
          status: string
          total: number
          truck_id: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          delivery_date?: string | null
          id?: string
          notes?: string | null
          owner_id: string
          paid?: number
          product_id?: string | null
          product_name: string
          quantity?: number
          status?: string
          total?: number
          truck_id: string
          unit_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          delivery_date?: string | null
          id?: string
          notes?: string | null
          owner_id?: string
          paid?: number
          product_id?: string | null
          product_name?: string
          quantity?: number
          status?: string
          total?: number
          truck_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "truck_distributions_truck_id_fkey"
            columns: ["truck_id"]
            isOneToOne: false
            referencedRelation: "trucks"
            referencedColumns: ["id"]
          },
        ]
      }
      trucks: {
        Row: {
          created_at: string
          driver_name: string | null
          driver_phone: string | null
          driver_user_id: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          owner_id: string
          plate_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_name?: string | null
          driver_phone?: string | null
          driver_user_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          owner_id: string
          plate_number?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          driver_name?: string | null
          driver_phone?: string | null
          driver_user_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          owner_id?: string
          plate_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_link_users: { Args: Record<PropertyKey, never>; Returns: boolean }
      find_user_id_by_email: { Args: { _email: string }; Returns: string }
      has_active_subscription: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      redeem_activation_code: { Args: { _code: string }; Returns: Json }
      search_linkable_users: {
        Args: { _q: string }
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user" | "super_admin" | "driver"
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
    Enums: {
      app_role: ["admin", "user", "super_admin", "driver"],
    },
  },
} as const
