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
          required: boolean
        }
        Insert: {
          id?: never
          key: string
          kind: string
          label: string
          required?: boolean
        }
        Update: {
          id?: never
          key?: string
          kind?: string
          label?: string
          required?: boolean
        }
        Relationships: []
      }
      attribute_options: {
        Row: {
          attribute_def_id: number
          hidden: boolean
          id: number
          label: string
          sort: number
          value: string
          vendor_type_id: number | null
        }
        Insert: {
          attribute_def_id: number
          hidden?: boolean
          id?: never
          label: string
          sort?: number
          value: string
          vendor_type_id?: number | null
        }
        Update: {
          attribute_def_id?: number
          hidden?: boolean
          id?: never
          label?: string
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
          discount_source: string
          ends_at: string
          event_type: string
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number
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
          discount_source?: string
          ends_at: string
          event_type: string
          id?: string
          ip_hash?: string | null
          location_detail?: string | null
          location_id: number
          no_discount_reason?: string | null
          occasion: string
          prior_bookings: number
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
          discount_source?: string
          ends_at?: string
          event_type?: string
          id?: string
          ip_hash?: string | null
          location_detail?: string | null
          location_id?: number
          no_discount_reason?: string | null
          occasion?: string
          prior_bookings?: number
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
        }
        Relationships: [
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
          name: string
          sort: number
        }
        Insert: {
          country: string
          hidden?: boolean
          id?: never
          is_online?: boolean
          name: string
          sort?: number
        }
        Update: {
          country?: string
          hidden?: boolean
          id?: never
          is_online?: boolean
          name?: string
          sort?: number
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_lkr: number
          created_at: string
          created_by: string | null
          draft_token: string | null
          id: string
          note: string | null
          period_end: string | null
          period_start: string | null
          plan_id: number
          provider: string
          provider_ref: string | null
          status: string
          vendor_id: string | null
        }
        Insert: {
          amount_lkr: number
          created_at?: string
          created_by?: string | null
          draft_token?: string | null
          id?: string
          note?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_id: number
          provider: string
          provider_ref?: string | null
          status: string
          vendor_id?: string | null
        }
        Update: {
          amount_lkr?: number
          created_at?: string
          created_by?: string | null
          draft_token?: string | null
          id?: string
          note?: string | null
          period_end?: string | null
          period_start?: string | null
          plan_id?: number
          provider?: string
          provider_ref?: string | null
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
          name: string
          period_months: number
        }
        Insert: {
          amount_lkr: number
          free_until?: string | null
          id?: never
          key: string
          name: string
          period_months?: number
        }
        Update: {
          amount_lkr?: number
          free_until?: string | null
          id?: never
          key?: string
          name?: string
          period_months?: number
        }
        Relationships: []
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
        }
        Insert: {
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
        }
        Update: {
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
      vendor_images: {
        Row: {
          cf_image_id: string
          created_at: string
          height: number | null
          id: string
          kind: string
          sort: number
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
          vendor_id?: string
          width?: number | null
        }
        Relationships: [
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
          bio: string | null
          company_name: string | null
          created_at: string
          display_name: string
          email: string
          email_confirmed_at: string | null
          gender: string | null
          id: string
          links: Json
          listing_paid_until: string | null
          onboarded_at: string | null
          phone: string
          plan_id: number | null
          search_tsv: unknown
          suspended: boolean
          updated_at: string
          username: string
          vendor_type_id: number
          verified: boolean
          verified_at: string | null
        }
        Insert: {
          bio?: string | null
          company_name?: string | null
          created_at?: string
          display_name: string
          email: string
          email_confirmed_at?: string | null
          gender?: string | null
          id: string
          links?: Json
          listing_paid_until?: string | null
          onboarded_at?: string | null
          phone: string
          plan_id?: number | null
          search_tsv?: unknown
          suspended?: boolean
          updated_at?: string
          username: string
          vendor_type_id: number
          verified?: boolean
          verified_at?: string | null
        }
        Update: {
          bio?: string | null
          company_name?: string | null
          created_at?: string
          display_name?: string
          email?: string
          email_confirmed_at?: string | null
          gender?: string | null
          id?: string
          links?: Json
          listing_paid_until?: string | null
          onboarded_at?: string | null
          phone?: string
          plan_id?: number | null
          search_tsv?: unknown
          suspended?: boolean
          updated_at?: string
          username?: string
          vendor_type_id?: number
          verified?: boolean
          verified_at?: string | null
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
    }
    Views: {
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
          profile_image_id: string | null
          type_key: string | null
          type_name: string | null
          updated_at: string | null
          username: string | null
          vendor_type_id: number | null
          verified: boolean | null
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
      admin_change_vendor_type: {
        Args: { p_type: number; p_vendor: string }
        Returns: undefined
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
          discount_source: string
          ends_at: string
          event_type: string
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number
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
          discount_source: string
          ends_at: string
          event_type: string
          id: string
          ip_hash: string | null
          location_detail: string | null
          location_id: number
          no_discount_reason: string | null
          occasion: string
          prior_bookings: number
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
        }
        SetofOptions: {
          from: "*"
          to: "booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      bookings_expire_unanswered: { Args: never; Returns: number }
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
          highlights: string[]
          id: string
          languages: string[]
          locations: string[]
          profile_image_id: string
          total_count: number
          type_key: string
          type_name: string
          username: string
          verified: boolean
        }[]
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

