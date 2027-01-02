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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      brands: {
        Row: {
          created_at: string
          id: string
          logo: string | null
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          logo?: string | null
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          logo?: string | null
          name?: string
          slug?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description_en: string | null
          description_ru: string | null
          description_uz: string | null
          icon: string
          id: string
          image: string | null
          is_active: boolean
          name_en: string
          name_ru: string
          name_uz: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description_en?: string | null
          description_ru?: string | null
          description_uz?: string | null
          icon?: string
          id?: string
          image?: string | null
          is_active?: boolean
          name_en: string
          name_ru: string
          name_uz: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description_en?: string | null
          description_ru?: string | null
          description_uz?: string | null
          icon?: string
          id?: string
          image?: string | null
          is_active?: boolean
          name_en?: string
          name_ru?: string
          name_uz?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          orders_count: number
          phone: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          orders_count?: number
          phone: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          orders_count?: number
          phone?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      finance_entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          direction: string
          entry_date: string
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          direction: string
          entry_date?: string
          id?: string
          note?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          direction?: string
          entry_date?: string
          id?: string
          note?: string
        }
        Relationships: []
      }
      home_widgets: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          image: string | null
          is_enabled: boolean
          is_published: boolean
          item_limit: number
          link: string | null
          product_ids: string[]
          sort_order: number
          starts_at: string | null
          subtitle_en: string | null
          subtitle_ru: string | null
          subtitle_uz: string | null
          title_en: string | null
          title_ru: string
          title_uz: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          image?: string | null
          is_enabled?: boolean
          is_published?: boolean
          item_limit?: number
          link?: string | null
          product_ids?: string[]
          sort_order?: number
          starts_at?: string | null
          subtitle_en?: string | null
          subtitle_ru?: string | null
          subtitle_uz?: string | null
          title_en?: string | null
          title_ru?: string
          title_uz?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          image?: string | null
          is_enabled?: boolean
          is_published?: boolean
          item_limit?: number
          link?: string | null
          product_ids?: string[]
          sort_order?: number
          starts_at?: string | null
          subtitle_en?: string | null
          subtitle_ru?: string | null
          subtitle_uz?: string | null
          title_en?: string | null
          title_ru?: string
          title_uz?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      import_history: {
        Row: {
          created_at: string
          created_by: string | null
          created_count: number
          errors: NonNullable<Json>
          file_name: string
          id: string
          skipped_count: number
          updated_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_count?: number
          errors?: NonNullable<Json>
          file_name: string
          id?: string
          skipped_count?: number
          updated_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_count?: number
          errors?: NonNullable<Json>
          file_name?: string
          id?: string
          skipped_count?: number
          updated_count?: number
        }
        Relationships: []
      }
      inventory: {
        Row: {
          product_id: string
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          product_id: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          product_id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          change: number
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          product_id: string
          quantity_after: number
          reason: string
        }
        ComputedFields: never
        Insert: {
          change: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          product_id: string
          quantity_after: number
          reason?: string
        }
        Update: {
          change?: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          product_id?: string
          quantity_after?: number
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          seller_id: string | null
          china_departed_at: string | null
          color: string | null
          delivery_stage: string
          id: string
          name: string
          order_id: string
          original_price: number | null
          outfit_discount_percent: number
          outfit_rule_id: string | null
          price: number
          quantity_discount_percent: number
          product_id: string | null
          quantity: number
          size: string | null
        }
        ComputedFields: never
        Insert: {
          seller_id?: string | null
          china_departed_at?: string | null
          color?: string | null
          delivery_stage?: string
          id?: string
          name: string
          order_id: string
          original_price?: number | null
          outfit_discount_percent?: number
          outfit_rule_id?: string | null
          price: number
          quantity_discount_percent?: number
          product_id?: string | null
          quantity: number
          size?: string | null
        }
        Update: {
          seller_id?: string | null
          china_departed_at?: string | null
          color?: string | null
          delivery_stage?: string
          id?: string
          name?: string
          order_id?: string
          original_price?: number | null
          outfit_discount_percent?: number
          outfit_rule_id?: string | null
          price?: number
          quantity_discount_percent?: number
          product_id?: string | null
          quantity?: number
          size?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_outfit_rule_id_fkey"
            columns: ["outfit_rule_id"]
            isOneToOne: false
            referencedRelation: "outfit_discount_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          comment: string | null
          created_at: string
          customer_contacted: boolean
          customer_id: string | null
          customer_name: string
          id: string
          internal_note: string | null
          is_paid: boolean
          number: number
          phone: string
          status: Database["public"]["Enums"]["order_status"]
          total: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          comment?: string | null
          created_at?: string
          customer_contacted?: boolean
          customer_id?: string | null
          customer_name: string
          id?: string
          internal_note?: string | null
          is_paid?: boolean
          number?: number
          phone: string
          status?: Database["public"]["Enums"]["order_status"]
          total: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          comment?: string | null
          created_at?: string
          customer_contacted?: boolean
          customer_id?: string | null
          customer_name?: string
          id?: string
          internal_note?: string | null
          is_paid?: boolean
          number?: number
          phone?: string
          status?: Database["public"]["Enums"]["order_status"]
          total?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      quantity_discount_tiers: {
        Row: {
          created_at: string
          discount_percentage: number
          ends_at: string
          id: string
          is_active: boolean
          minimum_quantity: number
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percentage: number
          ends_at?: string
          id?: string
          is_active?: boolean
          minimum_quantity: number
          starts_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          discount_percentage?: number
          ends_at?: string
          id?: string
          is_active?: boolean
          minimum_quantity?: number
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      outfit_discount_rules: {
        Row: {
          additional_categories: string[]
          created_at: string
          discount_percentage: number
          discount_scope: string
          ends_at: string
          id: string
          is_active: boolean
          minimum_quantity: number
          name: string
          priority: number
          required_categories: string[]
          required_product_ids: string[]
          starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_categories?: string[]
          created_at?: string
          discount_percentage: number
          discount_scope?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          minimum_quantity?: number
          name: string
          priority?: number
          required_categories?: string[]
          required_product_ids?: string[]
          starts_at?: string
          updated_at?: string
        }
        Update: {
          additional_categories?: string[]
          created_at?: string
          discount_percentage?: number
          discount_scope?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          minimum_quantity?: number
          name?: string
          priority?: number
          required_categories?: string[]
          required_product_ids?: string[]
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      popular_searches: {
        Row: {
          hits: number
          query: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          query: string
          updated_at?: string
        }
        Update: {
          hits?: number
          query?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_images: {
        Row: {
          created_at: string
          id: string
          product_id: string
          sort_order: number
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          sort_order?: number
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          sort_order?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_outfit_images: {
        Row: {
          color: string
          created_at: string
          id: string
          image_url: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          image_url: string
          product_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          image_url?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_outfit_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          color: string | null
          created_at: string
          id: string
          price: number | null
          product_id: string
          size: string | null
          sku: string
          stock: number
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          price?: number | null
          product_id: string
          size?: string | null
          sku: string
          stock?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          price?: number | null
          product_id?: string
          size?: string | null
          sku?: string
          stock?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          seller_id: string | null
          barcode: string | null
          brand_id: string | null
          category_id: string
          colors: string[]
          created_at: string
          description_en: string | null
          description_ru: string
          description_uz: string | null
          id: string
          is_active: boolean
          is_featured: boolean
          name_en: string | null
          name_ru: string
          name_uz: string | null
          old_price: number | null
          outfit_category: string | null
          outfit_default_position: string
          outfit_default_scale: number
          outfit_enabled: boolean
          outfit_layer_priority: number
          popularity: number
          price: number
          sizes: string[]
          sku: string
          slug: string
          specs: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          seller_id?: string | null
          barcode?: string | null
          brand_id?: string | null
          category_id: string
          colors?: string[]
          created_at?: string
          description_en?: string | null
          description_ru?: string
          description_uz?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name_en?: string | null
          name_ru: string
          name_uz?: string | null
          old_price?: number | null
          outfit_category?: string | null
          outfit_default_position?: string
          outfit_default_scale?: number
          outfit_enabled?: boolean
          outfit_layer_priority?: number
          popularity?: number
          price: number
          sizes?: string[]
          sku: string
          slug: string
          specs?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          seller_id?: string | null
          barcode?: string | null
          brand_id?: string | null
          category_id?: string
          colors?: string[]
          created_at?: string
          description_en?: string | null
          description_ru?: string
          description_uz?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name_en?: string | null
          name_ru?: string
          name_uz?: string | null
          old_price?: number | null
          outfit_category?: string | null
          outfit_default_position?: string
          outfit_default_scale?: number
          outfit_enabled?: boolean
          outfit_layer_priority?: number
          popularity?: number
          price?: number
          sizes?: string[]
          sku?: string
          slug?: string
          specs?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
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
          address: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          preferred_locale: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          preferred_locale?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          preferred_locale?: string
          updated_at?: string
        }
        Relationships: []
      }
      promotions: {
        Row: {
          category_id: string | null
          created_at: string
          discount_percent: number
          ends_at: string
          id: string
          is_active: boolean
          name: string
          product_ids: string[]
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          discount_percent: number
          ends_at: string
          id?: string
          is_active?: boolean
          name: string
          product_ids?: string[]
          starts_at: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          discount_percent?: number
          ends_at?: string
          id?: string
          is_active?: boolean
          name?: string
          product_ids?: string[]
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_outfits: {
        Row: {
          composition_data: NonNullable<Json>
          created_at: string
          id: string
          name: string
          selected_items: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          composition_data?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          selected_items?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          composition_data?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          selected_items?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      search_history: {
        Row: {
          created_at: string
          id: string
          query: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          query: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          query?: string
          user_id?: string
        }
        Relationships: []
      }
      seller_applications: {
        Row: {
          admin_note: string | null
          email: string | null
          notified_at: string | null
          seller_id: string | null
          user_id: string | null
          categories: string[]
          comment: string | null
          contact_name: string
          created_at: string
          id: string
          instagram: string | null
          items_range: string | null
          locale: string | null
          phone: string
          shop_name: string
          status: string
          telegram: string | null
          updated_at: string
        }
        Insert: {
          admin_note?: string | null
          email?: string | null
          notified_at?: string | null
          seller_id?: string | null
          user_id?: string | null
          categories?: string[]
          comment?: string | null
          contact_name: string
          created_at?: string
          id?: string
          instagram?: string | null
          items_range?: string | null
          locale?: string | null
          phone: string
          shop_name: string
          status?: string
          telegram?: string | null
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          email?: string | null
          notified_at?: string | null
          seller_id?: string | null
          user_id?: string | null
          categories?: string[]
          comment?: string | null
          contact_name?: string
          created_at?: string
          id?: string
          instagram?: string | null
          items_range?: string | null
          locale?: string | null
          phone?: string
          shop_name?: string
          status?: string
          telegram?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seller_members: {
        Row: { created_at: string; role: string; seller_id: string; user_id: string }
        Insert: { created_at?: string; role?: string; seller_id: string; user_id: string }
        Update: { created_at?: string; role?: string; seller_id?: string; user_id?: string }
        Relationships: [
          { foreignKeyName: "seller_members_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      assembly_points: {
        Row: { address: string; created_at: string; hours: string | null; id: string; is_active: boolean; landmark: string | null; map_url: string | null; name: string; phone: string | null; updated_at: string }
        Insert: { address: string; created_at?: string; hours?: string | null; id?: string; is_active?: boolean; landmark?: string | null; map_url?: string | null; name: string; phone?: string | null; updated_at?: string }
        Update: { address?: string; created_at?: string; hours?: string | null; id?: string; is_active?: boolean; landmark?: string | null; map_url?: string | null; name?: string; phone?: string | null; updated_at?: string }
        Relationships: []
      }
      seller_orders: {
        Row: { created_at: string; discount: number; id: string; items_count: number; order_id: string; seller_id: string; seller_note: string | null; status: string; status_changed_at: string | null; subtotal: number; total: number; updated_at: string; order_number: number | null; commission_percent: number; commission: number; payout: number; paid_at: string | null; paid_method: string | null; paid_by: string | null; notified_at: string | null }
        Insert: { created_at?: string; discount?: number; id?: string; items_count?: number; order_id: string; seller_id: string; seller_note?: string | null; status?: string; status_changed_at?: string | null; subtotal?: number; total?: number; updated_at?: string; order_number?: number | null; commission_percent?: number; commission?: number; payout?: number; paid_at?: string | null; paid_method?: string | null; paid_by?: string | null; notified_at?: string | null }
        Update: { created_at?: string; discount?: number; id?: string; items_count?: number; order_id?: string; seller_id?: string; seller_note?: string | null; status?: string; status_changed_at?: string | null; subtotal?: number; total?: number; updated_at?: string; order_number?: number | null; commission_percent?: number; commission?: number; payout?: number; paid_at?: string | null; paid_method?: string | null; paid_by?: string | null; notified_at?: string | null }
        Relationships: [
          { foreignKeyName: "seller_orders_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "seller_orders_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      seller_discounts: {
        Row: { look_min_items: number; look_percent: number; seller_id: string; updated_at: string }
        Insert: { look_min_items?: number; look_percent?: number; seller_id: string; updated_at?: string }
        Update: { look_min_items?: number; look_percent?: number; seller_id?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "seller_discounts_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: true; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      seller_promo_codes: {
        Row: { code: string; created_at: string; ends_at: string; id: string; is_active: boolean; max_uses: number | null; percent: number; seller_id: string; starts_at: string; uses: number }
        Insert: { code: string; created_at?: string; ends_at?: string; id?: string; is_active?: boolean; max_uses?: number | null; percent: number; seller_id: string; starts_at?: string; uses?: number }
        Update: { code?: string; created_at?: string; ends_at?: string; id?: string; is_active?: boolean; max_uses?: number | null; percent?: number; seller_id?: string; starts_at?: string; uses?: number }
        Relationships: [
          { foreignKeyName: "seller_promo_codes_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      seller_payouts: {
        Row: { amount: number; created_at: string; created_by: string | null; id: string; note: string | null; paid_on: string; seller_id: string }
        Insert: { amount: number; created_at?: string; created_by?: string | null; id?: string; note?: string | null; paid_on?: string; seller_id: string }
        Update: { amount?: number; created_at?: string; created_by?: string | null; id?: string; note?: string | null; paid_on?: string; seller_id?: string }
        Relationships: [
          { foreignKeyName: "seller_payouts_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      seller_stock_moves: {
        Row: { change: number; color: string | null; created_at: string; created_by: string | null; id: string; note: string | null; order_id: string | null; product_id: string; quantity_after: number; reason: string; seller_id: string | null; size: string | null; variant_id: string | null }
        Insert: { change: number; color?: string | null; created_at?: string; created_by?: string | null; id?: string; note?: string | null; order_id?: string | null; product_id: string; quantity_after: number; reason: string; seller_id?: string | null; size?: string | null; variant_id?: string | null }
        Update: { change?: number; color?: string | null; created_at?: string; created_by?: string | null; id?: string; note?: string | null; order_id?: string | null; product_id?: string; quantity_after?: number; reason?: string; seller_id?: string | null; size?: string | null; variant_id?: string | null }
        Relationships: [
          { foreignKeyName: "seller_stock_moves_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] },
        ]
      }
      activity_log: {
        Row: { action: string; actor: string | null; actor_email: string | null; actor_kind: string; at: string; changes: Json; entity: string; id: number; row_id: string | null; seller_id: string | null; title: string | null }
        Insert: { action: string; actor?: string | null; actor_email?: string | null; actor_kind?: string; at?: string; changes?: Json; entity: string; id?: number; row_id?: string | null; seller_id?: string | null; title?: string | null }
        Update: { action?: string; actor?: string | null; actor_email?: string | null; actor_kind?: string; at?: string; changes?: Json; entity?: string; id?: number; row_id?: string | null; seller_id?: string | null; title?: string | null }
        Relationships: [
          { foreignKeyName: "activity_log_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      seller_finance_entries: {
        Row: { amount: number; category: string; created_at: string; created_by: string | null; direction: string; entry_date: string; id: string; note: string | null; seller_id: string; updated_at: string }
        Insert: { amount: number; category: string; created_at?: string; created_by?: string | null; direction: string; entry_date?: string; id?: string; note?: string | null; seller_id: string; updated_at?: string }
        Update: { amount?: number; category?: string; created_at?: string; created_by?: string | null; direction?: string; entry_date?: string; id?: string; note?: string | null; seller_id?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "seller_finance_entries_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      support_messages: {
        Row: { author_id: string | null; body: string; created_at: string; from_admin: boolean; id: string; notified_at: string | null; read_at: string | null; seller_id: string }
        Insert: { author_id?: string | null; body: string; created_at?: string; from_admin: boolean; id?: string; notified_at?: string | null; read_at?: string | null; seller_id: string }
        Update: { author_id?: string | null; body?: string; created_at?: string; from_admin?: boolean; id?: string; notified_at?: string | null; read_at?: string | null; seller_id?: string }
        Relationships: [
          { foreignKeyName: "support_messages_seller_id_fkey"; columns: ["seller_id"]; isOneToOne: false; referencedRelation: "sellers"; referencedColumns: ["id"] },
        ]
      }
      seller_telegram: {
        Row: { chat_id: number; linked_at: string; seller_id: string; last_report_on: string | null }
        Insert: { chat_id: number; linked_at?: string; seller_id: string; last_report_on?: string | null }
        Update: { chat_id?: number; linked_at?: string; seller_id?: string; last_report_on?: string | null }
        Relationships: []
      }
      sellers: {
        Row: { status_note: string | null; status_changed_at: string | null; status_notified_at: string | null; admin_notified_at: string | null; contact_name: string | null; published_at: string | null; cover: string | null; description: string | null; instagram: string | null; tg_channel: string | null; commission_free_until: string | null; commission_percent: number; created_at: string; id: string; is_default: boolean; is_own: boolean; logo: string | null; name: string; phone: string | null; sku_prefix: string; slug: string; status: string; telegram: string | null; updated_at: string; low_stock_threshold: number }
        Insert: { status_note?: string | null; status_changed_at?: string | null; status_notified_at?: string | null; admin_notified_at?: string | null; contact_name?: string | null; published_at?: string | null; cover?: string | null; description?: string | null; instagram?: string | null; tg_channel?: string | null; commission_free_until?: string | null; commission_percent?: number; created_at?: string; id?: string; is_default?: boolean; is_own?: boolean; logo?: string | null; name: string; phone?: string | null; sku_prefix: string; slug: string; status?: string; telegram?: string | null; updated_at?: string; low_stock_threshold?: number }
        Update: { status_note?: string | null; status_changed_at?: string | null; status_notified_at?: string | null; admin_notified_at?: string | null; contact_name?: string | null; published_at?: string | null; cover?: string | null; description?: string | null; instagram?: string | null; tg_channel?: string | null; commission_free_until?: string | null; commission_percent?: number; created_at?: string; id?: string; is_default?: boolean; is_own?: boolean; logo?: string | null; name?: string; phone?: string | null; sku_prefix?: string; slug?: string; status?: string; telegram?: string | null; updated_at?: string; low_stock_threshold?: number }
        Relationships: []
      }
      store_settings: {
        Row: {
          address: string
          currency: string
          default_locale: string
          delivery_info: string | null
          email: string | null
          id: number
          instagram: string | null
          languages: string[]
          logo: string | null
          phone: string
          return_policy: string | null
          store_name: string
          telegram: string | null
          updated_at: string
          working_hours: string
        }
        ComputedFields: never
        Insert: {
          address: string
          currency?: string
          default_locale?: string
          delivery_info?: string | null
          email?: string | null
          id: number
          instagram?: string | null
          languages?: string[]
          logo?: string | null
          phone: string
          return_policy?: string | null
          store_name: string
          telegram?: string | null
          updated_at?: string
          working_hours: string
        }
        Update: {
          address?: string
          currency?: string
          default_locale?: string
          delivery_info?: string | null
          email?: string | null
          id?: number
          instagram?: string | null
          languages?: string[]
          logo?: string | null
          phone?: string
          return_policy?: string | null
          store_name?: string
          telegram?: string | null
          updated_at?: string
          working_hours?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weekly_looks: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          items: Json
          sort_order: number
          title_en: string | null
          title_ru: string
          title_uz: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          items?: Json
          sort_order?: number
          title_en?: string | null
          title_ru: string
          title_uz?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          items?: Json
          sort_order?: number
          title_en?: string | null
          title_ru?: string
          title_uz?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      seller_finance_months: {
        Args: { _sellers: string[]; _from: string; _to: string }
        Returns: { seller_id: string; month: string; kind: string; category: string; amount: number; commission: number; items: number; cnt: number }[]
      }
      seller_support_send: { Args: { _seller: string; _body: string }; Returns: string }
      admin_support_send: { Args: { _seller: string; _body: string }; Returns: string }
      support_mark_read: { Args: { _seller: string; _as_admin: boolean }; Returns: number }
      admin_support_threads: {
        Args: Record<PropertyKey, never>
        Returns: { seller_id: string; seller_name: string; seller_status: string; last_body: string; last_at: string; last_from_admin: boolean; unread: number; total: number }[]
      }
      admin_add_seller_member: { Args: { _email: string; _seller: string }; Returns: string }
      admin_move_products: { Args: { _products: string[]; _seller: string }; Returns: number }
      admin_seller_members: { Args: { _seller: string }; Returns: { created_at: string; email: string; user_id: string }[] }
      seller_set_part_status: { Args: { _note?: string | null; _part: string; _status: string }; Returns: string }
      seller_balances: {
        Args: never
        Returns: { seller_id: string; seller_name: string; is_own: boolean; earned_total: number; earned_commission: number; earned_payout: number; collected_by_shop: number; pending_total: number; pending_payout: number; paid: number; due: number }[]
      }
      seller_stock_move: {
        Args: { _color: string | null; _delta: number; _note?: string | null; _product: string; _reason: string; _size: string | null }
        Returns: { variant_quantity: number; product_quantity: number }[]
      }
      seller_stock_count: { Args: { _product: string; _rows: Json }; Returns: number }
      seller_set_low_stock: { Args: { _seller: string; _threshold: number }; Returns: number }
      seller_set_part_paid: { Args: { _method?: string | null; _paid: boolean; _part: string }; Returns: string | null }
      seller_telegram_code: { Args: { _seller: string }; Returns: string }
      seller_telegram_unlink: { Args: { _seller: string }; Returns: undefined }
      seller_import_products: { Args: { _category?: string | null; _publish?: boolean; _rows: Json; _seller: string }; Returns: Json }
      track_product_events: { Args: { _looks: string[] | null; _views: string[] | null }; Returns: undefined }
      seller_trial_report: { Args: { _seller: string }; Returns: Json }
      seller_set_stock: { Args: { _product: string; _quantity: number }; Returns: number }
      seller_update_profile: { Args: { _logo: string | null; _name: string; _phone: string | null; _seller: string; _telegram: string | null }; Returns: undefined }
      adjust_stock: {
        Args: {
          _delta: number
          _note: string
          _product: string
          _reason: string
        }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      quantity_discount_for: { Args: { _count: number }; Returns: number }
      cancel_my_order: { Args: { _order: string; _phone: string }; Returns: string }
      log_search: { Args: { _q: string }; Returns: undefined }
      my_order_statuses: {
        Args: { _ids: string[]; _phone: string }
        Returns: {
          cancelled_by: string | null
          id: string
          status: Database["public"]["Enums"]["order_status"]
        }[]
      }
      outfit_category_matches: {
        Args: { _actual: string; _required: string }
        Returns: boolean
      }
      place_order: {
        Args: {
          _address: string
          _comment: string
          _items: Json
          _name: string
          _phone: string
        }
        Returns: Json
      }
      quote_outfit: { Args: { _items: Json }; Returns: Json }
      my_seller_application: {
        Args: Record<PropertyKey, never>
        Returns: {
          admin_note: string | null
          comment: string | null
          contact_name: string
          created_at: string
          id: string
          instagram: string | null
          phone: string
          seller_id: string | null
          shop_name: string
          status: string
          telegram: string | null
        }[]
      }
      submit_my_seller_application: {
        Args: { _comment: string | null; _contact_name: string; _instagram: string | null; _locale: string; _phone: string; _shop_name: string; _telegram: string | null }
        Returns: string
      }
      open_my_shop: {
        Args: { _shop_name: string; _contact_name: string; _phone: string; _instagram: string | null; _telegram: string | null }
        Returns: string
      }
      admin_set_seller_status: {
        Args: { _seller: string; _status: string; _note?: string | null }
        Returns: undefined
      }
      shop_readiness: {
        Args: { _sellers: string[] }
        Returns: {
          seller_id: string
          products: number
          active_products: number
          with_photo: number
          in_stock: number
          has_logo: boolean
          has_description: boolean
          has_phone: boolean
          telegram_linked: boolean
        }[]
      }
      admin_approve_seller_application: {
        Args: { _id: string; _commission?: number; _free_until?: string | null }
        Returns: string
      }
      admin_reject_seller_application: {
        Args: { _id: string; _note: string | null }
        Returns: undefined
      }
      seller_update_shop: {
        Args: { _seller: string; _name: string; _logo: string | null; _cover: string | null; _phone: string | null; _telegram: string | null; _instagram: string | null; _tg_channel: string | null; _description: string | null }
        Returns: undefined
      }
      submit_seller_application: {
        Args: {
          _categories: string[]
          _comment: string
          _contact_name: string
          _instagram: string
          _items_range: string
          _locale: string
          _phone: string
          _shop_name: string
          _telegram: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "customer"
        | "owner"
        | "product_manager"
        | "order_manager"
        | "inventory_manager"
      order_status:
        | "new"
        | "pending"
        | "confirmed"
        | "processing"
        | "ready"
        | "shipped"
        | "delivered"
        | "cancelled"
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
      app_role: [
        "admin",
        "customer",
        "owner",
        "product_manager",
        "order_manager",
        "inventory_manager",
      ],
      order_status: [
        "new",
        "pending",
        "confirmed",
        "processing",
        "ready",
        "shipped",
        "delivered",
        "cancelled",
      ],
    },
  },
} as const
