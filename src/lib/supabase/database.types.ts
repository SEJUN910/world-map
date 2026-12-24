export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      // Hearts and comments (supabase/migrations/202612010001_hearts_comments.sql). Comments are
      // reached only through the list/post/delete/report functions below.
      event_reaction_counts: {
        Row: { event_id: string; hearts: number; comments: number };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // LukeMap Church (supabase/migrations/202612070001_churches.sql): public read of published rows;
      // written by the OSM import (service key) and the admin functions.
      churches: {
        Row: { id: string; country_code: string; name: string; denomination: string | null; latitude: number; longitude: number; address: string | null; geo_address: string | null; region: string | null; district: string | null; website: string | null; phone: string | null; service_times: string | null; source: string; source_id: string | null; status: string; verified_at: string | null; created_at: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // Read own (and admin); written only through submit_church_request.
      church_requests: {
        Row: { id: string; user_id: string; church_id: string | null; kind: string; country_code: string; name: string; denomination: string | null; latitude: number; longitude: number; address: string | null; region: string | null; website: string | null; phone: string | null; service_times: string | null; role: string; note: string | null; status: string; reject_reason: string | null; reviewed_at: string | null; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      event_hearts: {
        Row: { event_id: string; user_id: string; created_at: string };
        Insert: { event_id: string; user_id: string; created_at?: string };
        Update: never;
        Relationships: [];
      };
      // Public read; written only by store_weather (supabase/migrations/202611300004_now_picks.sql).
      shop_items: {
        Row: { id: string; name: string; note: string; keyword: string; category: string; tags: string[]; season: string | null; featured: boolean; status: string; coupang_link: string | null; sort: number; created_at: string; updated_at: string };
        Insert: { id: string; name: string; note?: string; keyword: string; category: string; tags?: string[]; season?: string | null; featured?: boolean; status?: string; coupang_link?: string | null; sort?: number; updated_at?: string };
        Update: { name?: string; note?: string; keyword?: string; category?: string; tags?: string[]; season?: string | null; featured?: boolean; status?: string; coupang_link?: string | null; sort?: number; updated_at?: string };
        Relationships: [];
      };
      blog_posts: {
        Row: { notion_id: string; slug: string; title: string; summary: string; topic: string | null; sources: string; published_on: string | null; has_cover: boolean; blocks: Json; image_keys: string[]; edited_at: string; synced_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      shop_products: {
        Row: { item_key: string; keyword: string; results: Json; landing_url: string | null; pinned_product_id: string | null; fetched_at: string | null; attempted_at: string | null; error: string | null };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      weather_daily: {
        Row: { cell_lat: number; cell_lon: number; day: string; weather_code: number; temp_max: number | null; temp_min: number | null; precip_prob: number | null; fetched_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      event_images: {
        Row: {
          created_at: string;
          event_id: string;
          storage_path: string;
        };
        Insert: {
          created_at?: string;
          event_id: string;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "event_images_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: true;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          country_code: string;
          address: string;
          author_id: string | null;
          created_at: string;
          description: string;
          description_content: Json | null;
          major_festival: string | null;
          date_approximate: boolean;
          end_date: string | null;
          event_status: string;
          id: string;
          latitude: number;
          longitude: number;
          official_url: string;
          publication_status: string;
          region: string;
          region_code: string;
          /** Generated from the address (Korea): district (si/gun/gu) or null. */
          district: string | null;
          slug: string;
          source_name: string | null;
          source_id: string | null;
          source_image_url: string | null;
          source_image_license: string | null;
          source_image_credit: string | null;
          organizer: string | null;
          price_info: string | null;
          category: string;
          tags: string[];
          source_url: string | null;
          source_provider: string | null;
          source_reference_date: string | null;
          source_synced_at: string | null;
          start_date: string | null;
          timezone: string;
          title: string;
          updated_at: string;
          venue: string;
        };
        Insert: {
          country_code?: string;
          address?: string;
          author_id?: string | null;
          created_at?: string;
          description?: string;
          description_content?: Json | null;
          major_festival?: string | null;
          date_approximate?: boolean;
          end_date?: string | null;
          event_status?: string;
          id?: string;
          latitude: number;
          longitude: number;
          official_url?: string;
          publication_status?: string;
          region: string;
          region_code: string;
          slug: string;
          source_name?: string | null;
          source_id?: string | null;
          source_image_url?: string | null;
          source_image_license?: string | null;
          source_image_credit?: string | null;
          organizer?: string | null;
          price_info?: string | null;
          category?: string;
          tags?: string[];
          source_url?: string | null;
          source_provider?: string | null;
          source_reference_date?: string | null;
          source_synced_at?: string | null;
          start_date?: string | null;
          timezone?: string;
          title: string;
          updated_at?: string;
          venue: string;
        };
        Update: {
          country_code?: string;
          address?: string;
          author_id?: string | null;
          created_at?: string;
          description?: string;
          description_content?: Json | null;
          major_festival?: string | null;
          date_approximate?: boolean;
          end_date?: string | null;
          event_status?: string;
          id?: string;
          latitude?: number;
          longitude?: number;
          official_url?: string;
          publication_status?: string;
          region?: string;
          region_code?: string;
          slug?: string;
          source_name?: string | null;
          source_id?: string | null;
          source_image_url?: string | null;
          source_image_license?: string | null;
          source_image_credit?: string | null;
          organizer?: string | null;
          price_info?: string | null;
          category?: string;
          tags?: string[];
          source_url?: string | null;
          source_provider?: string | null;
          source_reference_date?: string | null;
          source_synced_at?: string | null;
          start_date?: string | null;
          timezone?: string;
          title?: string;
          updated_at?: string;
          venue?: string;
        };
        Relationships: [
          {
            foreignKeyName: "events_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "visitors";
            referencedColumns: ["id"];
          },
        ];
      };
      extraction_jobs: {
        Row: {
          created_at: string;
          event_id: string;
          id: string;
          result: Json | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          event_id: string;
          id?: string;
          result?: Json | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          id?: string;
          result?: Json | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extraction_jobs_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          created_at: string;
          event_id: string;
          id: string;
          reason: string;
          reporter_id: string;
          status: string;
        };
        Insert: {
          created_at?: string;
          event_id: string;
          id?: string;
          reason: string;
          reporter_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          id?: string;
          reason?: string;
          reporter_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "visitors";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_events: {
        Row: {
          created_at: string;
          event_id: string;
          visitor_id: string;
        };
        Insert: {
          created_at?: string;
          event_id: string;
          visitor_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          visitor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_events_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_events_visitor_id_fkey";
            columns: ["visitor_id"];
            isOneToOne: false;
            referencedRelation: "visitors";
            referencedColumns: ["id"];
          },
        ];
      };
      visitors: {
        Row: {
          created_at: string;
          id: string;
        };
        Insert: {
          created_at?: string;
          id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      event_regions: {
        Row: {
          country_code: string | null;
          code: string | null;
          name: string | null;
        };
        Relationships: [];
      };
      event_districts: {
        Row: {
          country_code: string | null;
          region_code: string | null;
          region: string | null;
          district: string | null;
          listed: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      begin_event_account_handoff: { Args: never; Returns: string };
      complete_event_account_handoff: { Args: { p_token: string }; Returns: number };
      record_analytics: { Args: { p_key: string; p_id: string; p_kind: string; p_event_id: string | null; p_visitor: string; p_session: string; p_path: string; p_country: string | null; p_locale: string; p_referrer: string }; Returns: undefined };
      record_analytics_v2: { Args: { p_key: string; p_id: string; p_kind: string; p_event_id: string | null; p_visitor: string; p_session: string; p_path: string; p_country: string | null; p_locale: string; p_referrer: string; p_visitor_country: string | null; p_device: string | null; p_search_query: string | null; p_result_count: number | null; p_filter_key: string | null; p_filter_value: string | null; p_link_type: string | null; p_link_service: string | null; p_via?: string | null }; Returns: undefined };
      rollup_analytics_daily: { Args: { p_key: string; p_from?: string; p_to?: string }; Returns: number };
      admin_analytics_summary: { Args: { p_days?: number; p_retention_days?: number }; Returns: Json };
      admin_analytics_pages: { Args: { p_days?: number }; Returns: Json };
      search_suggestion: { Args: { p_country: string; p_query: string; p_today: string }; Returns: string | null };
      recommended_events: { Args: { p_country: string; p_today: string; p_region?: string; p_category?: string; p_tag?: string; p_words?: string[]; p_limit?: number }; Returns: string[] };
      ranked_event_ids: { Args: { p_ids: string[]; p_day: string }; Returns: { id: string; ord: number }[] };
      category_counts: { Args: { p_country: string; p_today: string }; Returns: { category: string; n: number }[] };
      weather_cells: { Args: never; Returns: { cell_lat: number; cell_lon: number }[] };
      store_weather: { Args: { p_key: string; p_rows: Json }; Returns: number };
      claim_shop_run: { Args: { p_key: string; p_source: string; p_platform: string; p_slot: number | null; p_request: string | null }; Returns: Json };
      finish_shop_run: { Args: { p_key: string; p_id: string; p_outcome: string; p_rows: Json }; Returns: Json };
      admin_shop_runs: { Args: never; Returns: { source: string; platform: string; slot: number | null; started_at: string; finished_at: string | null; status: string; attempted: number; failed: number; saved: number; empty_results: number; products: number }[] };
      store_shop_products: { Args: { p_key: string; p_rows: Json }; Returns: number };
      admin_store_hidden_shop_products: { Args: { p_key: string; p_rows: Json }; Returns: number };
      admin_publish_shop_item: { Args: { p_item_key: string; p_product_id: string }; Returns: boolean };
      store_blog_posts: { Args: { p_key: string; p_rows: Json; p_keep: string[] }; Returns: number };
      admin_pin_shop_product: { Args: { p_item_key: string; p_product_id: string | null }; Returns: boolean };
      now_picks: { Args: { p_country: string; p_today: string; p_until: string; p_limit?: number }; Returns: { id: string; when_code: string; weather: string | null; temp_max: number | null; setting: string }[] };
      popular_now: { Args: { p_country: string; p_today: string; p_limit?: number }; Returns: string[] };
      hot_events: { Args: { p_country: string; p_today: string; p_limit?: number }; Returns: { event_id: string; score: number; views: number }[] };
      recent_comments: { Args: { p_country: string; p_limit?: number }; Returns: { id: string; event_id: string; author_name: string; body: string; created_at: string }[] };
      purge_analytics_hits: { Args: { p_key: string; p_days?: number }; Returns: number };
      traffic_totals: { Args: { p_key: string }; Returns: Json };
      is_admin: { Args: never; Returns: boolean };
      list_comments: { Args: { p_event: string; p_before?: string | null; p_limit?: number }; Returns: { id: string; author_name: string; body: string; created_at: string; mine: boolean }[] };
      post_comment: { Args: { p_event: string; p_body: string }; Returns: string };
      edit_festival_dates: { Args: { p_event: string; p_start: string; p_end: string; p_source?: string | null }; Returns: boolean };
      admin_festival_date_edits: { Args: { p_limit?: number }; Returns: { id: string; event_id: string; event_title: string; country_code: string; user_name: string; user_email: string | null; old_start: string | null; old_end: string | null; old_approximate: boolean; new_start: string; new_end: string; source_url: string | null; created_at: string }[] };
      delete_comment: { Args: { p_id: string }; Returns: boolean };
      report_comment: { Args: { p_id: string }; Returns: boolean };
      admin_comments: { Args: { p_limit?: number }; Returns: { id: string; event_id: string; event_title: string; author_name: string; body: string; status: string; reports: number; created_at: string }[] };
      admin_set_comment_status: { Args: { p_id: string; p_status: string }; Returns: boolean };
      record_country_request: { Args: { p_key: string; p_visitor: string; p_country: string; p_ip_day: string }; Returns: string };
      submit_church_request: { Args: { p_kind: string; p_church: string | null; p_country: string; p_name: string; p_denomination: string | null; p_latitude: number; p_longitude: number; p_address: string; p_region: string | null; p_website: string | null; p_phone: string | null; p_service_times: string | null; p_role: string; p_note: string | null }; Returns: string };
      admin_review_church_request: { Args: { p_request: string; p_approve: boolean; p_reason?: string | null }; Returns: string | null };
      admin_set_church_status: { Args: { p_church: string; p_status: string }; Returns: undefined };
      country_request_summary: { Args: never; Returns: { country_code: string; total_count: number; recent_count: number; last_requested_at: string }[] };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
