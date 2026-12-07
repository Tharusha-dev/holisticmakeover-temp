export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      admin_notification_emails: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          category_id: number | null
          created_at: string
          filters: Json | null
          id: number
          result_count: number | null
          session_id: string | null
          type: string
          vendor_id: string | null
        }
        Insert: {
          category_id?: number | null
          created_at?: string
          filters?: Json | null
          id?: never
          result_count?: number | null
          session_id?: string | null
          type: string
          vendor_id?: string | null
        }
        Update: {
          category_id?: number | null
          created_at?: string
          filters?: Json | null
          id?: never
          result_count?: number | null
          session_id?: string | null
          type?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "analytics_events_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      attribute_defs: {
        Row: {
          id: number
          key: string
          kind: string
          label: string
          parent_def_id: number | null
          required: boolean
        }
        Insert: {
          id?: never
          key: string
          kind: string
          label: string
          parent_def_id?: number | null
          required?: boolean
        }
        Update: {
          id?: never
          key?: string
          kind?: string
          label?: string
          parent_def_id?: number | null
          required?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "attribute_defs_parent_def_id_fkey"
            columns: ["parent_def_id"]
            isOneToOne: false
            referencedRelation: "attribute_defs"
            referencedColumns: ["id"]
          },
        ]
      }
      attribute_options: {
        Row: {
          attribute_def_id: number
          hidden: boolean
          id: number
          label: string
          parent_option_id: number | null
          sort: number
          value: string
          vendor_type_id: number | null
        }
        Insert: {
          attribute_def_id: number
          hidden?: boolean
          id?: never
          label: string
          parent_option_id?: number | null
          sort?: number
          value: string
          vendor_type_id?: number | null
        }
        Update: {
          attribute_def_id?: number
          hidden?: boolean
          id?: never
          label?: string
          parent_option_id?: number | null
          sort?: number
          value?: string
          vendor_type_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "attribute_options_attribute_def_id_fkey"
            columns: ["attribute_def_id"]
            isOneToOne: false
            referencedRelation: "attribute_defs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attribute_options_parent_option_id_fkey"
            columns: ["parent_option_id"]
            isOneToOne: false
            referencedRelation: "attribute_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attribute_options_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string
          created_at: string
          diff: Json | null
          id: number
          row_id: string | null
          table: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_role: string
          created_at?: string
          diff?: Json | null
          id?: never
          row_id?: string | null
          table: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string
          created_at?: string
          diff?: Json | null
          id?: never
          row_id?: string | null
          table?: string
        }
        Relationships: []
      }
      availability_blocks: {
        Row: {
          all_day: boolean
          created_at: string
          ends_at: string
          id: number
          starts_at: string
          vendor_id: string
        }
        Insert: {
          all_day?: boolean
          created_at?: string
          ends_at: string
          id?: never
          starts_at: string
          vendor_id: string
        }
        Update: {
          all_day?: boolean
          created_at?: string
          ends_at?: string
          id?: never
          starts_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_blocks_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_blocks_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_blocks_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_rule_exceptions: {
        Row: {
          day: string
          rule_id: number
        }
        Insert: {
          day: string
          rule_id: number
        }
        Update: {
          day?: string
          rule_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "availability_rule_exceptions_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "availability_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      availability_rules: {
        Row: {
          created_at: string
          end_time: string
          id: number
          start_time: string
          valid_from: string
          valid_to: string | null
          vendor_id: string
          weekday: number
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: never
          start_time: string
          valid_from?: string
          valid_to?: string | null
          vendor_id: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: never
          start_time?: string
          valid_from?: string
          valid_to?: string | null
          vendor_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "availability_rules_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_rules_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_rules_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_customers: {
        Row: {
          blocked_at: string
          blocked_by: string | null
          id: number
          kind: string
          reason: string
          unblocked_at: string | null
          unblocked_by: string | null
          value: string
        }
        Insert: {
          blocked_at?: string
          blocked_by?: string | null
          id?: never
          kind: string
          reason: string
          unblocked_at?: string | null
          unblocked_by?: string | null
          value: string
        }
        Update: {
          blocked_at?: string
          blocked_by?: string | null
          id?: never
          kind?: string
          reason?: string
          unblocked_at?: string | null
          unblocked_by?: string | null
          value?: string
        }
        Relationships: []
      }
      booking_requests: {
        Row: {
          booking_value_lkr: number | null
          created_at: string
          customer_email: string
          customer_key: string | null
          customer_mobile: string | null
          customer_name: string
          customer_phone: string
          customer_responded_at: string | null
          customer_response: string | null
          discount_pct: number
          discount_removed_at: string | null
          discount_removed_by: string | null
          discount_removed_reason: string | null
          discount_source: string
          ends_at: string
          event_type: string
          flash_offer_id: string | null
          guest_rooms: number | null
          guests: number | null
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number | null
          prior_bookings_count: number | null
          ref_no: string
          reminder_sent_at: string | null
          returning_count: number
          review_note: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shared_contact: boolean
          source_search: Json | null
          special_requirements: string | null
          standard_fee_lkr: number | null
          starts_at: string
          status: string
          status_changed_at: string
          tier: string
          vendor_confirmed_at: string | null
          vendor_id: string
          vendor_type_id: number
          venue_space_id: string | null
          venue_space_name: string | null
        }
        Insert: {
          booking_value_lkr?: number | null
          created_at?: string
          customer_email: string
          customer_key?: string | null
          customer_mobile?: string | null
          customer_name: string
          customer_phone: string
          customer_responded_at?: string | null
          customer_response?: string | null
          discount_pct?: number
          discount_removed_at?: string | null
          discount_removed_by?: string | null
          discount_removed_reason?: string | null
          discount_source?: string
          ends_at: string
          event_type: string
          flash_offer_id?: string | null
          guest_rooms?: number | null
          guests?: number | null
          id?: string
          ip_hash?: string | null
          location_detail?: string | null
          location_id: number
          no_discount_reason?: string | null
          occasion: string
          prior_bookings?: number | null
          prior_bookings_count?: number | null
          ref_no: string
          reminder_sent_at?: string | null
          returning_count?: number
          review_note?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shared_contact?: boolean
          source_search?: Json | null
          special_requirements?: string | null
          standard_fee_lkr?: number | null
          starts_at: string
          status?: string
          status_changed_at?: string
          tier?: string
          vendor_confirmed_at?: string | null
          vendor_id: string
          vendor_type_id: number
          venue_space_id?: string | null
          venue_space_name?: string | null
        }
        Update: {
          booking_value_lkr?: number | null
          created_at?: string
          customer_email?: string
          customer_key?: string | null
          customer_mobile?: string | null
          customer_name?: string
          customer_phone?: string
          customer_responded_at?: string | null
          customer_response?: string | null
          discount_pct?: number
          discount_removed_at?: string | null
          discount_removed_by?: string | null
          discount_removed_reason?: string | null
          discount_source?: string
          ends_at?: string
          event_type?: string
          flash_offer_id?: string | null
          guest_rooms?: number | null
          guests?: number | null
          id?: string
          ip_hash?: string | null
          location_detail?: string | null
          location_id?: number
          no_discount_reason?: string | null
          occasion?: string
          prior_bookings?: number | null
          prior_bookings_count?: number | null
          ref_no?: string
          reminder_sent_at?: string | null
          returning_count?: number
          review_note?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shared_contact?: boolean
          source_search?: Json | null
          special_requirements?: string | null
          standard_fee_lkr?: number | null
          starts_at?: string
          status?: string
          status_changed_at?: string
          tier?: string
          vendor_confirmed_at?: string | null
          vendor_id?: string
          vendor_type_id?: number
          venue_space_id?: string | null
          venue_space_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_requests_flash_fk"
            columns: ["flash_offer_id"]
            isOneToOne: false
            referencedRelation: "flash_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_venue_space_id_fkey"
            columns: ["venue_space_id"]
            isOneToOne: false
            referencedRelation: "venue_spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_tokens: {
        Row: {
          booking_request_id: string
          created_at: string
          expires_at: string
          token: string
          used_at: string | null
        }
        Insert: {
          booking_request_id: string
          created_at?: string
          expires_at: string
          token: string
          used_at?: string | null
        }
        Update: {
          booking_request_id?: string
          created_at?: string
          expires_at?: string
          token?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_tokens_booking_request_id_fkey"
            columns: ["booking_request_id"]
            isOneToOne: true
            referencedRelation: "booking_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          allows_online: boolean
          id: number
          key: string
          name: string
          sort: number
        }
        Insert: {
          allows_online?: boolean
          id?: never
          key: string
          name: string
          sort?: number
        }
        Update: {
          allows_online?: boolean
          id?: never
          key?: string
          name?: string
          sort?: number
        }
        Relationships: []
      }
      customer_overrides: {
        Row: {
          customer_key: string
          reason: string
          set_at: string
          set_by: string | null
          tier: string
        }
        Insert: {
          customer_key: string
          reason: string
          set_at?: string
          set_by?: string | null
          tier: string
        }
        Update: {
          customer_key?: string
          reason?: string
          set_at?: string
          set_by?: string | null
          tier?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          attempts: number
          booking_request_id: string | null
          created_at: string
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: Json
          provider_id: string | null
          reply_to: string | null
          sent_at: string | null
          status: string
          subject: string
          template: string
          to: string
          vendor_id: string | null
        }
        Insert: {
          attempts?: number
          booking_request_id?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          provider_id?: string | null
          reply_to?: string | null
          sent_at?: string | null
          status?: string
          subject: string
          template: string
          to: string
          vendor_id?: string | null
        }
        Update: {
          attempts?: number
          booking_request_id?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          provider_id?: string | null
          reply_to?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          template?: string
          to?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_log_booking_request_id_fkey"
            columns: ["booking_request_id"]
            isOneToOne: false
            referencedRelation: "booking_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_log_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      flash_offer_vendors: {
        Row: {
          invited_at: string
          offer_id: string
          pct: number | null
          responded_at: string | null
          status: string
          vendor_id: string
        }
        Insert: {
          invited_at?: string
          offer_id: string
          pct?: number | null
          responded_at?: string | null
          status?: string
          vendor_id: string
        }
        Update: {
          invited_at?: string
          offer_id?: string
          pct?: number | null
          responded_at?: string | null
          status?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flash_offer_vendors_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "flash_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flash_offer_vendors_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flash_offer_vendors_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flash_offer_vendors_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      flash_offers: {
        Row: {
          audience: string
          created_at: string
          created_by: string | null
          ended_at: string | null
          ends_at: string
          groups: string[]
          id: string
          max_pct: number
          name: string
          starts_at: string
          vendors_choose_pct: boolean
        }
        Insert: {
          audience?: string
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          ends_at: string
          groups: string[]
          id?: string
          max_pct: number
          name: string
          starts_at: string
          vendors_choose_pct?: boolean
        }
        Update: {
          audience?: string
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          ends_at?: string
          groups?: string[]
          id?: string
          max_pct?: number
          name?: string
          starts_at?: string
          vendors_choose_pct?: boolean
        }
        Relationships: []
      }
      languages: {
        Row: {
          extended: boolean
          hidden: boolean
          id: number
          name: string
          sort: number
        }
        Insert: {
          extended?: boolean
          hidden?: boolean
          id?: never
          name: string
          sort?: number
        }
        Update: {
          extended?: boolean
          hidden?: boolean
          id?: never
          name?: string
          sort?: number
        }
        Relationships: []
      }
      locations: {
        Row: {
          country: string
          hidden: boolean
          id: number
          is_online: boolean
          kind: string
          name: string
          parent_id: number | null
          sort: number
        }
        Insert: {
          country: string
          hidden?: boolean
          id?: never
          is_online?: boolean
          kind?: string
          name: string
          parent_id?: number | null
          sort?: number
        }
        Update: {
          country?: string
          hidden?: boolean
          id?: never
          is_online?: boolean
          kind?: string
          name?: string
          parent_id?: number | null
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "locations_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_lkr: number
          created_at: string
          created_by: string | null
          draft_token: string | null
          gateway_payment_id: string | null
          id: string
          method: string | null
          note: string | null
          order_id: string | null
          paid_at: string | null
          period_end: string | null
          period_start: string | null
          plan_id: number
          provider: string
          provider_ref: string | null
          purpose: string
          raw_notify: Json | null
          status: string
          vendor_id: string | null
        }
        Insert: {
          amount_lkr: number
          created_at?: string
          created_by?: string | null
          draft_token?: string | null
          gateway_payment_id?: string | null
          id?: string
          method?: string | null
          note?: string | null
          order_id?: string | null
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_id: number
          provider: string
          provider_ref?: string | null
          purpose?: string
          raw_notify?: Json | null
          status: string
          vendor_id?: string | null
        }
        Update: {
          amount_lkr?: number
          created_at?: string
          created_by?: string | null
          draft_token?: string | null
          gateway_payment_id?: string | null
          id?: string
          method?: string | null
          note?: string | null
          order_id?: string | null
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_id?: number
          provider?: string
          provider_ref?: string | null
          purpose?: string
          raw_notify?: Json | null
          status?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "price_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      price_plans: {
        Row: {
          amount_lkr: number
          free_until: string | null
          id: number
          key: string
          kind: string
          name: string
          note: string | null
          period_months: number
          promo_amount_lkr: number | null
          promo_until: string | null
        }
        Insert: {
          amount_lkr: number
          free_until?: string | null
          id?: never
          key: string
          kind?: string
          name: string
          note?: string | null
          period_months?: number
          promo_amount_lkr?: number | null
          promo_until?: string | null
        }
        Update: {
          amount_lkr?: number
          free_until?: string | null
          id?: never
          key?: string
          kind?: string
          name?: string
          note?: string | null
          period_months?: number
          promo_amount_lkr?: number | null
          promo_until?: string | null
        }
        Relationships: []
      }
      profile_videos: {
        Row: {
          amount_lkr: number
          created_at: string
          delivered_at: string | null
          id: string
          note: string | null
          payment_id: string | null
          source: string
          status: string
          updated_by: string | null
          vendor_id: string
        }
        Insert: {
          amount_lkr?: number
          created_at?: string
          delivered_at?: string | null
          id?: string
          note?: string | null
          payment_id?: string | null
          source: string
          status?: string
          updated_by?: string | null
          vendor_id: string
        }
        Update: {
          amount_lkr?: number
          created_at?: string
          delivered_at?: string | null
          id?: string
          note?: string | null
          payment_id?: string | null
          source?: string
          status?: string
          updated_by?: string | null
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_videos_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_videos_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: true
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_videos_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: true
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_videos_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: true
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          key: string
          value: Json
        }
        Insert: {
          key: string
          value: Json
        }
        Update: {
          key?: string
          value?: Json
        }
        Relationships: []
      }
      signup_drafts: {
        Row: {
          billing_address: string | null
          billing_city: string | null
          company_name: string | null
          created_at: string
          email: string | null
          expires_at: string
          name: string | null
          payment_id: string | null
          phone: string | null
          plan_id: number | null
          token: string
          updated_at: string
          username: string | null
          vendor_type_id: number | null
          video_addon: boolean
          video_payment_id: string | null
        }
        Insert: {
          billing_address?: string | null
          billing_city?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          name?: string | null
          payment_id?: string | null
          phone?: string | null
          plan_id?: number | null
          token?: string
          updated_at?: string
          username?: string | null
          vendor_type_id?: number | null
          video_addon?: boolean
          video_payment_id?: string | null
        }
        Update: {
          billing_address?: string | null
          billing_city?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          name?: string | null
          payment_id?: string | null
          phone?: string | null
          plan_id?: number | null
          token?: string
          updated_at?: string
          username?: string | null
          vendor_type_id?: number | null
          video_addon?: boolean
          video_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signup_drafts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "price_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signup_drafts_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
        ]
      }
      tier_checks: {
        Row: {
          created_at: string
          customer_key: string
          device: string
          id: number
        }
        Insert: {
          created_at?: string
          customer_key: string
          device: string
          id?: never
        }
        Update: {
          created_at?: string
          customer_key?: string
          device?: string
          id?: never
        }
        Relationships: []
      }
      type_attributes: {
        Row: {
          attribute_def_id: number
          filterable: boolean
          label: string | null
          required: boolean | null
          sort: number
          vendor_type_id: number
        }
        Insert: {
          attribute_def_id: number
          filterable?: boolean
          label?: string | null
          required?: boolean | null
          sort?: number
          vendor_type_id: number
        }
        Update: {
          attribute_def_id?: number
          filterable?: boolean
          label?: string | null
          required?: boolean | null
          sort?: number
          vendor_type_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "type_attributes_attribute_def_id_fkey"
            columns: ["attribute_def_id"]
            isOneToOne: false
            referencedRelation: "attribute_defs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "type_attributes_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_attributes: {
        Row: {
          attribute_option_id: number
          vendor_id: string
        }
        Insert: {
          attribute_option_id: number
          vendor_id: string
        }
        Update: {
          attribute_option_id?: number
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_attributes_attribute_option_id_fkey"
            columns: ["attribute_option_id"]
            isOneToOne: false
            referencedRelation: "attribute_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_attributes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_attributes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_attributes_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_blackouts: {
        Row: {
          created_at: string
          end_date: string
          id: number
          reason: string | null
          start_date: string
          vendor_id: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: never
          reason?: string | null
          start_date: string
          vendor_id: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: never
          reason?: string | null
          start_date?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_blackouts_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_blackouts_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_blackouts_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_images: {
        Row: {
          cf_image_id: string
          created_at: string
          height: number | null
          id: string
          kind: string
          sort: number
          space_id: string | null
          vendor_id: string
          width: number | null
        }
        Insert: {
          cf_image_id: string
          created_at?: string
          height?: number | null
          id?: string
          kind: string
          sort?: number
          space_id?: string | null
          vendor_id: string
          width?: number | null
        }
        Update: {
          cf_image_id?: string
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          sort?: number
          space_id?: string | null
          vendor_id?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_images_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "venue_spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_images_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_images_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_images_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_languages: {
        Row: {
          language_id: number
          vendor_id: string
        }
        Insert: {
          language_id: number
          vendor_id: string
        }
        Update: {
          language_id?: number
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_languages_language_id_fkey"
            columns: ["language_id"]
            isOneToOne: false
            referencedRelation: "languages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_languages_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_languages_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_languages_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_locations: {
        Row: {
          location_id: number
          vendor_id: string
        }
        Insert: {
          location_id: number
          vendor_id: string
        }
        Update: {
          location_id?: number
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_locations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_locations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_locations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_types: {
        Row: {
          category_id: number
          extended_languages: boolean
          has_gender: boolean
          id: number
          key: string
          name: string
          plural: string
          price_plan_id: number
          sort: number
        }
        Insert: {
          category_id: number
          extended_languages?: boolean
          has_gender?: boolean
          id?: never
          key: string
          name: string
          plural: string
          price_plan_id: number
          sort?: number
        }
        Update: {
          category_id?: number
          extended_languages?: boolean
          has_gender?: boolean
          id?: never
          key?: string
          name?: string
          plural?: string
          price_plan_id?: number
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendor_types_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_types_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "vendor_types_price_plan_id_fkey"
            columns: ["price_plan_id"]
            isOneToOne: false
            referencedRelation: "price_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          billing_address: string | null
          billing_city: string | null
          bio: string | null
          company_name: string | null
          created_at: string
          created_by_admin: boolean
          display_name: string
          email: string
          email_confirmed_at: string | null
          gender: string | null
          id: string
          invited_at: string | null
          links: Json
          listing_paid_until: string | null
          loyalty_partner: boolean
          onboarded_at: string | null
          phone: string
          plan_id: number | null
          search_tsv: unknown
          suspended: boolean
          updated_at: string
          username: string
          vendor_type_id: number
          venue_address: string | null
          venue_airport_km: number | null
          venue_built_year: number | null
          venue_faqs: Json
          venue_getting_there: string | null
          venue_guest_rooms: number | null
          venue_largest_space_sqft: number | null
          venue_max_guests: number | null
          venue_parking: string | null
          venue_parking_spaces: number | null
          venue_policies: Json
          venue_renovated_year: number | null
          venue_seasons: Json | null
          venue_total_space_sqft: number | null
          verified: boolean
          verified_at: string | null
          youtube_video_id: string | null
        }
        Insert: {
          billing_address?: string | null
          billing_city?: string | null
          bio?: string | null
          company_name?: string | null
          created_at?: string
          created_by_admin?: boolean
          display_name: string
          email: string
          email_confirmed_at?: string | null
          gender?: string | null
          id: string
          invited_at?: string | null
          links?: Json
          listing_paid_until?: string | null
          loyalty_partner?: boolean
          onboarded_at?: string | null
          phone: string
          plan_id?: number | null
          search_tsv?: unknown
          suspended?: boolean
          updated_at?: string
          username: string
          vendor_type_id: number
          venue_address?: string | null
          venue_airport_km?: number | null
          venue_built_year?: number | null
          venue_faqs?: Json
          venue_getting_there?: string | null
          venue_guest_rooms?: number | null
          venue_largest_space_sqft?: number | null
          venue_max_guests?: number | null
          venue_parking?: string | null
          venue_parking_spaces?: number | null
          venue_policies?: Json
          venue_renovated_year?: number | null
          venue_seasons?: Json | null
          venue_total_space_sqft?: number | null
          verified?: boolean
          verified_at?: string | null
          youtube_video_id?: string | null
        }
        Update: {
          billing_address?: string | null
          billing_city?: string | null
          bio?: string | null
          company_name?: string | null
          created_at?: string
          created_by_admin?: boolean
          display_name?: string
          email?: string
          email_confirmed_at?: string | null
          gender?: string | null
          id?: string
          invited_at?: string | null
          links?: Json
          listing_paid_until?: string | null
          loyalty_partner?: boolean
          onboarded_at?: string | null
          phone?: string
          plan_id?: number | null
          search_tsv?: unknown
          suspended?: boolean
          updated_at?: string
          username?: string
          vendor_type_id?: number
          venue_address?: string | null
          venue_airport_km?: number | null
          venue_built_year?: number | null
          venue_faqs?: Json
          venue_getting_there?: string | null
          venue_guest_rooms?: number | null
          venue_largest_space_sqft?: number | null
          venue_max_guests?: number | null
          venue_parking?: string | null
          venue_parking_spaces?: number | null
          venue_policies?: Json
          venue_renovated_year?: number | null
          venue_seasons?: Json | null
          venue_total_space_sqft?: number | null
          verified?: boolean
          verified_at?: string | null
          youtube_video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendors_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "price_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendors_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_spaces: {
        Row: {
          area_sqft: number | null
          cap_banquet: number | null
          cap_boardroom: number | null
          cap_cabaret: number | null
          cap_classroom: number | null
          cap_reception: number | null
          cap_theatre: number | null
          cap_ushape: number | null
          ceiling_ft: number | null
          created_at: string
          floor_level: string | null
          floor_plan_path: string | null
          id: string
          length_ft: number | null
          name: string
          setting: string
          sort: number
          tour_url: string | null
          updated_at: string
          vendor_id: string
          width_ft: number | null
        }
        Insert: {
          area_sqft?: number | null
          cap_banquet?: number | null
          cap_boardroom?: number | null
          cap_cabaret?: number | null
          cap_classroom?: number | null
          cap_reception?: number | null
          cap_theatre?: number | null
          cap_ushape?: number | null
          ceiling_ft?: number | null
          created_at?: string
          floor_level?: string | null
          floor_plan_path?: string | null
          id?: string
          length_ft?: number | null
          name: string
          setting?: string
          sort?: number
          tour_url?: string | null
          updated_at?: string
          vendor_id: string
          width_ft?: number | null
        }
        Update: {
          area_sqft?: number | null
          cap_banquet?: number | null
          cap_boardroom?: number | null
          cap_cabaret?: number | null
          cap_classroom?: number | null
          cap_reception?: number | null
          cap_theatre?: number | null
          cap_ushape?: number | null
          ceiling_ft?: number | null
          created_at?: string
          floor_level?: string | null
          floor_plan_path?: string | null
          id?: string
          length_ft?: number | null
          name?: string
          setting?: string
          sort?: number
          tour_url?: string | null
          updated_at?: string
          vendor_id?: string
          width_ft?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_spaces_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "admin_vendor_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_spaces_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendor_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_spaces_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      admin_customers: {
        Row: {
          blocked: boolean | null
          customer_key: string | null
          email: string | null
          first_booking: string | null
          has_venue: boolean | null
          last_booking: string | null
          mobile: string | null
          name: string | null
          requests: number | null
          tier: string | null
          tier_override: string | null
          verified: number | null
          verified_in_window: number | null
        }
        Relationships: []
      }
      admin_vendor_list: {
        Row: {
          category_key: string | null
          category_name: string | null
          created_at: string | null
          display_name: string | null
          email: string | null
          email_confirmed_at: string | null
          id: string | null
          listing_paid_until: string | null
          location_ids: number[] | null
          phone: string | null
          status: string | null
          suspended: boolean | null
          type_key: string | null
          type_name: string | null
          username: string | null
          vendor_type_id: number | null
          verified: boolean | null
          verified_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendors_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_public: {
        Row: {
          bio: string | null
          category_id: number | null
          category_key: string | null
          category_name: string | null
          company_name: string | null
          created_at: string | null
          display_name: string | null
          gender: string | null
          id: string | null
          links: Json | null
          loyalty_partner: boolean | null
          profile_image_id: string | null
          type_key: string | null
          type_name: string | null
          updated_at: string | null
          username: string | null
          vendor_type_id: number | null
          venue_address: string | null
          venue_airport_km: number | null
          venue_built_year: number | null
          venue_faqs: Json | null
          venue_getting_there: string | null
          venue_guest_rooms: number | null
          venue_largest_space_sqft: number | null
          venue_max_guests: number | null
          venue_parking: string | null
          venue_parking_spaces: number | null
          venue_policies: Json | null
          venue_renovated_year: number | null
          venue_seasons: Json | null
          venue_total_space_sqft: number | null
          verified: boolean | null
          youtube_video_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendors_vendor_type_id_fkey"
            columns: ["vendor_type_id"]
            isOneToOne: false
            referencedRelation: "vendor_types"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_analytics: { Args: never; Returns: Json }
      admin_booking_stats: { Args: { p_type?: string }; Returns: Json }
      admin_change_vendor_type: {
        Args: { p_type: number; p_vendor: string }
        Returns: undefined
      }
      admin_create_flash_offer: {
        Args: {
          p_audience: string
          p_ends_at: string
          p_max_pct: number
          p_name: string
          p_starts_at: string
          p_type_ids?: number[]
          p_vendor_ids?: string[]
          p_vendors_choose_pct: boolean
        }
        Returns: string
      }
      admin_remove_discount: {
        Args: { p_id: string; p_reason: string }
        Returns: {
          booking_value_lkr: number | null
          created_at: string
          customer_email: string
          customer_key: string | null
          customer_mobile: string | null
          customer_name: string
          customer_phone: string
          customer_responded_at: string | null
          customer_response: string | null
          discount_pct: number
          discount_removed_at: string | null
          discount_removed_by: string | null
          discount_removed_reason: string | null
          discount_source: string
          ends_at: string
          event_type: string
          flash_offer_id: string | null
          guest_rooms: number | null
          guests: number | null
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number | null
          prior_bookings_count: number | null
          ref_no: string
          reminder_sent_at: string | null
          returning_count: number
          review_note: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shared_contact: boolean
          source_search: Json | null
          special_requirements: string | null
          standard_fee_lkr: number | null
          starts_at: string
          status: string
          status_changed_at: string
          tier: string
          vendor_confirmed_at: string | null
          vendor_id: string
          vendor_type_id: number
          venue_space_id: string | null
          venue_space_name: string | null
        }
        SetofOptions: {
          from: "*"
          to: "booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_review_booking: {
        Args: { p_id: string; p_note?: string; p_verified: boolean }
        Returns: {
          booking_value_lkr: number | null
          created_at: string
          customer_email: string
          customer_key: string | null
          customer_mobile: string | null
          customer_name: string
          customer_phone: string
          customer_responded_at: string | null
          customer_response: string | null
          discount_pct: number
          discount_removed_at: string | null
          discount_removed_by: string | null
          discount_removed_reason: string | null
          discount_source: string
          ends_at: string
          event_type: string
          flash_offer_id: string | null
          guest_rooms: number | null
          guests: number | null
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number | null
          prior_bookings_count: number | null
          ref_no: string
          reminder_sent_at: string | null
          returning_count: number
          review_note: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shared_contact: boolean
          source_search: Json | null
          special_requirements: string | null
          standard_fee_lkr: number | null
          starts_at: string
          status: string
          status_changed_at: string
          tier: string
          vendor_confirmed_at: string | null
          vendor_id: string
          vendor_type_id: number
          venue_space_id: string | null
          venue_space_name: string | null
        }
        SetofOptions: {
          from: "*"
          to: "booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      availability_apply: {
        Args: {
          p_action: string
          p_days: string[]
          p_slots?: Json
          p_vendor: string
        }
        Returns: undefined
      }
      booking_customer_respond: {
        Args: { p_answer: string; p_token: string }
        Returns: string
      }
      booking_quote: {
        Args: {
          p_day?: string
          p_email: string
          p_phone: string
          p_vendor: string
        }
        Returns: Json
      }
      booking_set_status: {
        Args: { p_fee?: number; p_id: string; p_status: string }
        Returns: {
          booking_value_lkr: number | null
          created_at: string
          customer_email: string
          customer_key: string | null
          customer_mobile: string | null
          customer_name: string
          customer_phone: string
          customer_responded_at: string | null
          customer_response: string | null
          discount_pct: number
          discount_removed_at: string | null
          discount_removed_by: string | null
          discount_removed_reason: string | null
          discount_source: string
          ends_at: string
          event_type: string
          flash_offer_id: string | null
          guest_rooms: number | null
          guests: number | null
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number | null
          prior_bookings_count: number | null
          ref_no: string
          reminder_sent_at: string | null
          returning_count: number
          review_note: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shared_contact: boolean
          source_search: Json | null
          special_requirements: string | null
          standard_fee_lkr: number | null
          starts_at: string
          status: string
          status_changed_at: string
          tier: string
          vendor_confirmed_at: string | null
          vendor_id: string
          vendor_type_id: number
          venue_space_id: string | null
          venue_space_name: string | null
        }
        SetofOptions: {
          from: "*"
          to: "booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      bookings_expire_unanswered: { Args: never; Returns: number }
      email_change_tokens: {
        Args: { p_user: string }
        Returns: {
          current_token: string
          new_email: string
          new_token: string
        }[]
      }
      flash_live: { Args: never; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      search_vendors: {
        Args: {
          p_category: string
          p_ends_at?: string
          p_filters?: Json
          p_page?: number
          p_page_size?: number
          p_starts_at?: string
          p_type?: string
        }
        Returns: {
          display_name: string
          flash_pct: number
          highlights: string[]
          id: string
          languages: string[]
          locations: string[]
          loyalty_partner: boolean
          profile_image_id: string
          total_count: number
          type_key: string
          type_name: string
          username: string
          venue: Json
          verified: boolean
        }[]
      }
      vendor_blackout_dates: {
        Args: { p_from?: string; p_to?: string; p_vendor: string }
        Returns: {
          end_date: string
          reason: string
          start_date: string
        }[]
      }
      vendor_flash_pct: { Args: { p_vendor: string }; Returns: number }
      vendor_flash_respond: {
        Args: { p_join: boolean; p_offer: string; p_pct?: number }
        Returns: undefined
      }
      vendor_free_windows: {
        Args: { p_from: string; p_to: string; p_vendor: string }
        Returns: {
          day: string
          free: Json
        }[]
      }
      vendor_is_free: {
        Args: { p_ends_at: string; p_starts_at: string; p_vendor: string }
        Returns: boolean
      }
      vendor_overview: { Args: { p_vendor: string }; Returns: Json }
      vendor_reorder_images: {
        Args: { p_ids: string[]; p_vendor: string }
        Returns: undefined
      }
      vendor_save_profile: {
        Args: { p: Json; p_vendor: string }
        Returns: undefined
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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

