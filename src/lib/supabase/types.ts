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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      ai_conversations: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_invoice_jobs: {
        Row: AiInvoiceJobRow
        Insert: Partial<AiInvoiceJobRow> & { company_id: string; document_id: string; original_filename: string }
        Update: Partial<AiInvoiceJobRow>
        Relationships: []
      }
      ai_invoice_events: {
        Row: AiInvoiceEventRow
        Insert: Partial<AiInvoiceEventRow> & { job_id: string; company_id: string; action: string }
        Update: Partial<AiInvoiceEventRow>
        Relationships: []
      }
      ai_kitchen_sessions: {
        Row: {
          company_id: string
          conversation_id: string
          created_at: string
          event_id: string | null
          id: string
          state: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          conversation_id: string
          created_at?: string
          event_id?: string | null
          id?: string
          state: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          conversation_id?: string
          created_at?: string
          event_id?: string | null
          id?: string
          state?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_kitchen_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_kitchen_sessions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_kitchen_sessions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_kitchen_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          helpful: boolean | null
          id: string
          page_context: string | null
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          helpful?: boolean | null
          id?: string
          page_context?: string | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          helpful?: boolean | null
          id?: string
          page_context?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      approvals: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          module: string
          related_id: string
          related_table: string
          requested_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          module: string
          related_id: string
          related_table: string
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          module?: string
          related_id?: string
          related_table?: string
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approvals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          check_in: string | null
          check_out: string | null
          company_id: string
          created_at: string
          employee_id: string
          id: string
          notes: string | null
          status: string
          work_date: string
        }
        Insert: {
          check_in?: string | null
          check_out?: string | null
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          notes?: string | null
          status?: string
          work_date: string
        }
        Update: {
          check_in?: string | null
          check_out?: string | null
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          notes?: string | null
          status?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          budgeted_amount: number
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          department: string | null
          id: string
          month: number
          notes: string | null
          year: number
        }
        Insert: {
          budgeted_amount: number
          category: string
          company_id: string
          created_at?: string
          created_by?: string | null
          department?: string | null
          id?: string
          month: number
          notes?: string | null
          year: number
        }
        Update: {
          budgeted_amount?: number
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          department?: string | null
          id?: string
          month?: number
          notes?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "budgets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_performance: {
        Row: {
          campaign_id: string
          clicks: number | null
          company_id: string
          conversions: number | null
          created_at: string
          created_by: string | null
          document_id: string | null
          id: string
          impressions: number | null
          leads_generated: number | null
          report_date: string
          spend: number | null
        }
        Insert: {
          campaign_id: string
          clicks?: number | null
          company_id: string
          conversions?: number | null
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          impressions?: number | null
          leads_generated?: number | null
          report_date: string
          spend?: number | null
        }
        Update: {
          campaign_id?: string
          clicks?: number | null
          company_id?: string
          conversions?: number | null
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          impressions?: number | null
          leads_generated?: number | null
          report_date?: string
          spend?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_performance_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_performance_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_performance_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_performance_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          budget: number | null
          channel: string
          company_id: string
          created_at: string
          end_date: string | null
          id: string
          name: string
          objective: string | null
          start_date: string | null
          status: string
        }
        Insert: {
          budget?: number | null
          channel?: string
          company_id: string
          created_at?: string
          end_date?: string | null
          id?: string
          name: string
          objective?: string | null
          start_date?: string | null
          status?: string
        }
        Update: {
          budget?: number | null
          channel?: string
          company_id?: string
          created_at?: string
          end_date?: string | null
          id?: string
          name?: string
          objective?: string | null
          start_date?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_event_days: {
        Row: {
          second_menus: Json
          catering_event_id: string
          company_id: string
          created_at: string
          day_date: string
          event_time: string | null
          id: string
          meal_types: string[]
          menu_details: string | null
          price_per_pax: number | null
          remarks: string | null
          second_service_pax: number | null
          second_service_type: string | null
          service_pax: number
          service_type: string
          setup_time: string | null
          sort_order: number
        }
        Insert: {
          second_menus?: Json
          catering_event_id: string
          company_id: string
          created_at?: string
          day_date: string
          event_time?: string | null
          id?: string
          meal_types?: string[]
          menu_details?: string | null
          price_per_pax?: number | null
          remarks?: string | null
          second_service_pax?: number | null
          second_service_type?: string | null
          service_pax: number
          service_type: string
          setup_time?: string | null
          sort_order?: number
        }
        Update: {
          second_menus?: Json
          catering_event_id?: string
          company_id?: string
          created_at?: string
          day_date?: string
          event_time?: string | null
          id?: string
          meal_types?: string[]
          menu_details?: string | null
          price_per_pax?: number | null
          remarks?: string | null
          second_service_pax?: number | null
          second_service_type?: string | null
          service_pax?: number
          service_type?: string
          setup_time?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "catering_event_days_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_event_days_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      event_import_batches: {
        Row: { company_id: string; created_count: number; details: Json; file_name: string; id: string; imported_at: string; imported_by: string | null; sheet_name: string | null; skipped_count: number; updated_count: number }
        Insert: { company_id: string; created_count?: number; details?: Json; file_name: string; id?: string; imported_at?: string; imported_by?: string | null; sheet_name?: string | null; skipped_count?: number; updated_count?: number }
        Update: { company_id?: string; created_count?: number; details?: Json; file_name?: string; id?: string; imported_at?: string; imported_by?: string | null; sheet_name?: string | null; skipped_count?: number; updated_count?: number }
        Relationships: [
          {
            foreignKeyName: "event_import_batches_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_events: {
        Row: {
          amount_from_menus: boolean
          second_menus: Json
          end_time: string | null
          event_address: string | null
          autocount_quotation_no: string | null
          autocount_invoice_no: string | null
          catering_setup: string | null
          requirements: Json | null
          additional: Json | null
          extra_items: Json | null
          company_id: string
          created_at: string
          customer_id: string | null
          end_date: string | null
          event_date: string
          event_details: string | null
          event_name: string
          event_reference: string | null
          event_time: string | null
          event_type: string
          id: string
          kitchen_setup: string | null
          location: string | null
          meal_types: string[]
          menu_description: string | null
          package_menu_id: string | null
          pax_count: number | null
          pic_name: string | null
          pic_phone: string | null
          price_per_pax: number | null
          remarks: string | null
          sales_agent: string | null
          second_service_pax: number | null
          second_service_type: string | null
          service_pax: number | null
          service_type: string | null
          setup_time: string | null
          special_requirements: string | null
          status: Database["public"]["Enums"]["event_status"]
          total_amount: number | null
          updated_at: string
        }
        Insert: {
          amount_from_menus?: boolean
          second_menus?: Json
          end_time?: string | null
          event_address?: string | null
          autocount_quotation_no?: string | null
          autocount_invoice_no?: string | null
          catering_setup?: string | null
          requirements?: Json | null
          additional?: Json | null
          extra_items?: Json | null
          company_id: string
          created_at?: string
          customer_id?: string | null
          end_date?: string | null
          event_date: string
          event_details?: string | null
          event_name: string
          event_reference?: string | null
          event_time?: string | null
          event_type?: string
          id?: string
          kitchen_setup?: string | null
          location?: string | null
          meal_types?: string[]
          menu_description?: string | null
          package_menu_id?: string | null
          pax_count?: number | null
          pic_name?: string | null
          pic_phone?: string | null
          price_per_pax?: number | null
          remarks?: string | null
          sales_agent?: string | null
          second_service_pax?: number | null
          second_service_type?: string | null
          service_pax?: number | null
          service_type?: string | null
          setup_time?: string | null
          special_requirements?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          total_amount?: number | null
          updated_at?: string
        }
        Update: {
          amount_from_menus?: boolean
          second_menus?: Json
          end_time?: string | null
          event_address?: string | null
          autocount_quotation_no?: string | null
          autocount_invoice_no?: string | null
          catering_setup?: string | null
          requirements?: Json | null
          additional?: Json | null
          extra_items?: Json | null
          company_id?: string
          created_at?: string
          customer_id?: string | null
          end_date?: string | null
          event_date?: string
          event_details?: string | null
          event_name?: string
          event_reference?: string | null
          event_time?: string | null
          event_type?: string
          id?: string
          kitchen_setup?: string | null
          location?: string | null
          meal_types?: string[]
          menu_description?: string | null
          package_menu_id?: string | null
          pax_count?: number | null
          pic_name?: string | null
          pic_phone?: string | null
          price_per_pax?: number | null
          remarks?: string | null
          sales_agent?: string | null
          second_service_pax?: number | null
          second_service_type?: string | null
          service_pax?: number | null
          service_type?: string | null
          setup_time?: string | null
          special_requirements?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          total_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_events_package_menu_id_fkey"
            columns: ["package_menu_id"]
            isOneToOne: false
            referencedRelation: "package_menus"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          legal_name: string
          name: string
          registration_no: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          legal_name: string
          name: string
          registration_no?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          legal_name?: string
          name?: string
          registration_no?: string | null
        }
        Relationships: []
      }
      company_documents: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          doc_type: string
          document_id: string | null
          expiry_date: string | null
          id: string
          issued_date: string | null
          notes: string | null
          reference_number: string | null
          title: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          doc_type: string
          document_id?: string | null
          expiry_date?: string | null
          id?: string
          issued_date?: string | null
          notes?: string | null
          reference_number?: string | null
          title: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          doc_type?: string
          document_id?: string | null
          expiry_date?: string | null
          id?: string
          issued_date?: string | null
          notes?: string | null
          reference_number?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          campaign_id: string | null
          company_id: string
          content_type: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          platform: string
          scheduled_date: string | null
          status: string
          title: string
        }
        Insert: {
          campaign_id?: string | null
          company_id: string
          content_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          platform: string
          scheduled_date?: string | null
          status?: string
          title: string
        }
        Update: {
          campaign_id?: string | null
          company_id?: string
          content_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          platform?: string
          scheduled_date?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_categories: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          name: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_intake_submissions: {
        Row: {
          area: string | null
          billing_address: string | null
          company_id: string
          contact_person: string | null
          created_at: string
          customer_id: string | null
          delivery_address: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          registration_no: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sales_agent: string
          status: string
        }
        Insert: {
          area?: string | null
          billing_address?: string | null
          company_id: string
          contact_person?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_address?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          registration_no?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_agent: string
          status?: string
        }
        Update: {
          area?: string | null
          billing_address?: string | null
          company_id?: string
          contact_person?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_address?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          registration_no?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_agent?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_intake_submissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_intake_submissions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_intake_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_invoices: {
        Row: {
          amount: number
          catering_event_id: string | null
          company_id: string
          created_at: string
          customer_id: string
          description: string | null
          document_id: string | null
          due_date: string
          id: string
          invoice_date: string
          invoice_number: string
          quotation_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          tax_amount: number
          updated_at: string
        }
        Insert: {
          amount: number
          catering_event_id?: string | null
          company_id: string
          created_at?: string
          customer_id: string
          description?: string | null
          document_id?: string | null
          due_date: string
          id?: string
          invoice_date: string
          invoice_number: string
          quotation_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          tax_amount?: number
          updated_at?: string
        }
        Update: {
          amount?: number
          catering_event_id?: string | null
          company_id?: string
          created_at?: string
          customer_id?: string
          description?: string | null
          document_id?: string | null
          due_date?: string
          id?: string
          invoice_date?: string
          invoice_number?: string
          quotation_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          tax_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_invoices_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_invoices_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_invoices_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_payments: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          customer_invoice_id: string
          id: string
          payment_date: string
          payment_reference: string | null
          payment_remarks: string | null
          recorded_by: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          customer_invoice_id: string
          id?: string
          payment_date: string
          payment_reference?: string | null
          payment_remarks?: string | null
          recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          customer_invoice_id?: string
          id?: string
          payment_date?: string
          payment_reference?: string | null
          payment_remarks?: string | null
          recorded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_payments_customer_invoice_id_fkey"
            columns: ["customer_invoice_id"]
            isOneToOne: false
            referencedRelation: "customer_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_payments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          account_code: string | null
          area: string | null
          billing_address: string | null
          company_id: string
          contact_person: string | null
          created_at: string
          credit_limit: number | null
          credit_term: string | null
          delivery_address: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          registration_no: string | null
          sales_agent: string | null
          updated_at: string
        }
        Insert: {
          account_code?: string | null
          area?: string | null
          billing_address?: string | null
          company_id: string
          contact_person?: string | null
          created_at?: string
          credit_limit?: number | null
          credit_term?: string | null
          delivery_address?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          registration_no?: string | null
          sales_agent?: string | null
          updated_at?: string
        }
        Update: {
          account_code?: string | null
          area?: string | null
          billing_address?: string | null
          company_id?: string
          contact_person?: string | null
          created_at?: string
          credit_limit?: number | null
          credit_term?: string | null
          delivery_address?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          registration_no?: string | null
          sales_agent?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          admin_override: boolean
          admin_override_by: string | null
          admin_override_reason: string | null
          catering_event_day_id: string | null
          catering_event_id: string | null
          company_id: string
          completed_at: string | null
          completion_remarks: string | null
          created_at: string
          delivery_vendor_id: string | null
          driver_id: string | null
          id: string
          items_description: string | null
          location: string | null
          notes: string | null
          proof_status: string
          scheduled_time: string | null
          status: string
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          admin_override?: boolean
          admin_override_by?: string | null
          admin_override_reason?: string | null
          catering_event_day_id?: string | null
          catering_event_id?: string | null
          company_id: string
          completed_at?: string | null
          completion_remarks?: string | null
          created_at?: string
          delivery_vendor_id?: string | null
          driver_id?: string | null
          id?: string
          items_description?: string | null
          location?: string | null
          notes?: string | null
          proof_status?: string
          scheduled_time?: string | null
          status?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          admin_override?: boolean
          admin_override_by?: string | null
          admin_override_reason?: string | null
          catering_event_day_id?: string | null
          catering_event_id?: string | null
          company_id?: string
          completed_at?: string | null
          completion_remarks?: string | null
          created_at?: string
          delivery_vendor_id?: string | null
          driver_id?: string | null
          id?: string
          items_description?: string | null
          location?: string | null
          notes?: string | null
          proof_status?: string
          scheduled_time?: string | null
          status?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_catering_event_day_id_fkey"
            columns: ["catering_event_day_id"]
            isOneToOne: false
            referencedRelation: "catering_event_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_delivery_vendor_id_fkey"
            columns: ["delivery_vendor_id"]
            isOneToOne: false
            referencedRelation: "delivery_vendors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_vendors: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_vendors_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          company_id: string
          extracted_data: Json | null
          extraction_status: string
          file_type: string
          id: string
          markdown_at: string | null
          markdown_note: string | null
          markdown_status: string
          markdown_text: string | null
          module: string
          original_filename: string
          related_id: string | null
          related_table: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          storage_path: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          extracted_data?: Json | null
          extraction_status?: string
          file_type: string
          id?: string
          markdown_at?: string | null
          markdown_note?: string | null
          markdown_status?: string
          markdown_text?: string | null
          module: string
          original_filename: string
          related_id?: string | null
          related_table?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          storage_path: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          extracted_data?: Json | null
          extraction_status?: string
          file_type?: string
          id?: string
          markdown_at?: string | null
          markdown_note?: string | null
          markdown_status?: string
          markdown_text?: string | null
          module?: string
          original_filename?: string
          related_id?: string | null
          related_table?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_attendance: {
        Row: {
          attendance_date: string
          clock_in_distance_km: number | null
          clock_in_document_id: string | null
          clock_in_latitude: number | null
          clock_in_longitude: number | null
          clock_in_remarks: string | null
          clock_in_time: string | null
          clock_out_distance_km: number | null
          clock_out_document_id: string | null
          clock_out_latitude: number | null
          clock_out_longitude: number | null
          clock_out_remarks: string | null
          clock_out_time: string | null
          company_id: string
          corrected_at: string | null
          corrected_by: string | null
          correction_reason: string | null
          created_at: string
          driver_id: string | null
          driver_name: string | null
          id: string
          is_corrected: boolean
          is_off_day: boolean
        }
        Insert: {
          attendance_date: string
          clock_in_distance_km?: number | null
          clock_in_document_id?: string | null
          clock_in_latitude?: number | null
          clock_in_longitude?: number | null
          clock_in_remarks?: string | null
          clock_in_time?: string | null
          clock_out_distance_km?: number | null
          clock_out_document_id?: string | null
          clock_out_latitude?: number | null
          clock_out_longitude?: number | null
          clock_out_remarks?: string | null
          clock_out_time?: string | null
          company_id: string
          corrected_at?: string | null
          corrected_by?: string | null
          correction_reason?: string | null
          created_at?: string
          driver_id?: string | null
          driver_name?: string | null
          id?: string
          is_corrected?: boolean
          is_off_day?: boolean
        }
        Update: {
          attendance_date?: string
          clock_in_distance_km?: number | null
          clock_in_document_id?: string | null
          clock_in_latitude?: number | null
          clock_in_longitude?: number | null
          clock_in_remarks?: string | null
          clock_in_time?: string | null
          clock_out_distance_km?: number | null
          clock_out_document_id?: string | null
          clock_out_latitude?: number | null
          clock_out_longitude?: number | null
          clock_out_remarks?: string | null
          clock_out_time?: string | null
          company_id?: string
          corrected_at?: string | null
          corrected_by?: string | null
          correction_reason?: string | null
          created_at?: string
          driver_id?: string | null
          driver_name?: string | null
          id?: string
          is_corrected?: boolean
          is_off_day?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "driver_attendance_clock_in_document_id_fkey"
            columns: ["clock_in_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_attendance_clock_out_document_id_fkey"
            columns: ["clock_out_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_attendance_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_attendance_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_expenses: {
        Row: {
          amount: number
          category: string
          claimed_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          delivery_id: string | null
          distance_km: number | null
          document_id: string | null
          driver_id: string | null
          expense_date: string
          id: string
          notes: string | null
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          amount: number
          category: string
          claimed_by?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          delivery_id?: string | null
          distance_km?: number | null
          document_id?: string | null
          driver_id?: string | null
          expense_date: string
          id?: string
          notes?: string | null
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          amount?: number
          category?: string
          claimed_by?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          delivery_id?: string | null
          distance_km?: number | null
          document_id?: string | null
          driver_id?: string | null
          expense_date?: string
          id?: string
          notes?: string | null
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_expenses_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_expenses_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_expenses_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_expenses_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_expenses_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_profiles: {
        Row: {
          approved_latitude: number | null
          approved_longitude: number | null
          availability_status: string
          company_id: string
          created_at: string
          employee_id: string
          expected_clock_in_time: string
          id: string
          license_expiry: string | null
          license_number: string | null
          notes: string | null
          user_id: string | null
        }
        Insert: {
          approved_latitude?: number | null
          approved_longitude?: number | null
          availability_status?: string
          company_id: string
          created_at?: string
          employee_id: string
          expected_clock_in_time?: string
          id?: string
          license_expiry?: string | null
          license_number?: string | null
          notes?: string | null
          user_id?: string | null
        }
        Update: {
          approved_latitude?: number | null
          approved_longitude?: number | null
          availability_status?: string
          company_id?: string
          created_at?: string
          employee_id?: string
          expected_clock_in_time?: string
          id?: string
          license_expiry?: string | null
          license_number?: string | null
          notes?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_profiles_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_edit_history: {
        Row: {
          company_id: string
          created_at: string
          edited_by: string | null
          edited_by_name: string
          employee_id: string
          field: string
          id: string
          new_value: string | null
          old_value: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          edited_by?: string | null
          edited_by_name: string
          employee_id: string
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          edited_by?: string | null
          edited_by_name?: string
          employee_id?: string
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      employee_certificates: {
        Row: {
          cert_name: string
          cert_number: string | null
          cert_type: string
          company_id: string
          created_at: string
          document_id: string | null
          employee_id: string
          expiry_date: string | null
          id: string
          issued_date: string | null
        }
        Insert: {
          cert_name: string
          cert_number?: string | null
          cert_type?: string
          company_id: string
          created_at?: string
          document_id?: string | null
          employee_id: string
          expiry_date?: string | null
          id?: string
          issued_date?: string | null
        }
        Update: {
          cert_name?: string
          cert_number?: string | null
          cert_type?: string
          company_id?: string
          created_at?: string
          document_id?: string | null
          employee_id?: string
          expiry_date?: string | null
          id?: string
          issued_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_certificates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_certificates_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_certificates_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_files: {
        Row: {
          id: string
          employee_id: string
          company_id: string
          kind: string
          title: string
          issued_date: string | null
          storage_path: string
          original_filename: string
          content_type: string | null
          file_size: number | null
          uploaded_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          employee_id: string
          company_id: string
          kind: string
          title: string
          issued_date?: string | null
          storage_path: string
          original_filename: string
          content_type?: string | null
          file_size?: number | null
          uploaded_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          employee_id?: string
          company_id?: string
          kind?: string
          title?: string
          issued_date?: string | null
          storage_path?: string
          original_filename?: string
          content_type?: string | null
          file_size?: number | null
          uploaded_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_files_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_files_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_salaries: {
        Row: {
          employee_id: string
          company_id: string
          basic_rate: number | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          employee_id: string
          company_id: string
          basic_rate?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          employee_id?: string
          company_id?: string
          basic_rate?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_salaries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_salaries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_private_details: {
        Row: {
          bank_account_no: string | null
          bank_name: string | null
          company_id: string
          employee_id: string
          epf_no: string | null
          socso_no: string | null
          tax_no: string | null
          tax_branch: string | null
          bank_id: string | null
          bank_branch_code: string | null
          pay_basis: string | null
          payment_mode: string | null
          basic_rate: number | null
          updated_at: string
        }
        Insert: {
          bank_account_no?: string | null
          bank_name?: string | null
          company_id: string
          employee_id: string
          epf_no?: string | null
          socso_no?: string | null
          tax_no?: string | null
          tax_branch?: string | null
          bank_id?: string | null
          bank_branch_code?: string | null
          pay_basis?: string | null
          payment_mode?: string | null
          basic_rate?: number | null
          updated_at?: string
        }
        Update: {
          bank_account_no?: string | null
          bank_name?: string | null
          company_id?: string
          employee_id?: string
          epf_no?: string | null
          socso_no?: string | null
          tax_no?: string | null
          tax_branch?: string | null
          bank_id?: string | null
          bank_branch_code?: string | null
          pay_basis?: string | null
          payment_mode?: string | null
          basic_rate?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_private_details_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_private_details_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_probation: {
        Row: {
          id: string
          employee_id: string
          company_id: string
          start_date: string | null
          probation_months: number | null
          original_end_date: string | null
          current_end_date: string | null
          source: string
          position_in_letter: string | null
          letter_date: string | null
          offer_letter_document_id: string | null
          needs_verification: boolean
          verification_note: string | null
          is_confirmed: boolean
          confirmed_date: string | null
          confirmation_letter_status: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          employee_id: string
          company_id: string
          start_date?: string | null
          probation_months?: number | null
          original_end_date?: string | null
          current_end_date?: string | null
          source?: string
          position_in_letter?: string | null
          letter_date?: string | null
          offer_letter_document_id?: string | null
          needs_verification?: boolean
          verification_note?: string | null
          is_confirmed?: boolean
          confirmed_date?: string | null
          confirmation_letter_status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          employee_id?: string
          company_id?: string
          start_date?: string | null
          probation_months?: number | null
          original_end_date?: string | null
          current_end_date?: string | null
          source?: string
          position_in_letter?: string | null
          letter_date?: string | null
          offer_letter_document_id?: string | null
          needs_verification?: boolean
          verification_note?: string | null
          is_confirmed?: boolean
          confirmed_date?: string | null
          confirmation_letter_status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_probation_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_probation_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_probation_events: {
        Row: {
          id: string
          probation_id: string
          employee_id: string
          company_id: string
          kind: string
          reason: string | null
          notes: string | null
          evidence_document_id: string | null
          previous_end_date: string | null
          new_end_date: string | null
          extension_months: number | null
          effective_date: string | null
          letter_text: string | null
          status: string
          requested_by: string | null
          requested_by_name: string | null
          requested_at: string
          decided_by: string | null
          decided_by_name: string | null
          decided_at: string | null
          decision_note: string | null
          issued_at: string | null
          issued_document_id: string | null
          issued_file_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          probation_id: string
          employee_id: string
          company_id: string
          kind: string
          reason?: string | null
          notes?: string | null
          evidence_document_id?: string | null
          previous_end_date?: string | null
          new_end_date?: string | null
          extension_months?: number | null
          effective_date?: string | null
          letter_text?: string | null
          status?: string
          requested_by?: string | null
          requested_by_name?: string | null
          requested_at?: string
          decided_by?: string | null
          decided_by_name?: string | null
          decided_at?: string | null
          decision_note?: string | null
          issued_at?: string | null
          issued_document_id?: string | null
          issued_file_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          probation_id?: string
          employee_id?: string
          company_id?: string
          kind?: string
          reason?: string | null
          notes?: string | null
          evidence_document_id?: string | null
          previous_end_date?: string | null
          new_end_date?: string | null
          extension_months?: number | null
          effective_date?: string | null
          letter_text?: string | null
          status?: string
          requested_by?: string | null
          requested_by_name?: string | null
          requested_at?: string
          decided_by?: string | null
          decided_by_name?: string | null
          decided_at?: string | null
          decision_note?: string | null
          issued_at?: string | null
          issued_document_id?: string | null
          issued_file_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_probation_events_probation_id_fkey"
            columns: ["probation_id"]
            isOneToOne: false
            referencedRelation: "employee_probation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_probation_events_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_probation_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          company_id: string
          created_at: string
          department: string | null
          email: string | null
          employment_type: string
          full_name: string
          ic_passport_no: string | null
          id: string
          join_date: string | null
          phone: string | null
          position: string | null
          resign_date: string | null
          status: string
          user_id: string | null
          branch: string | null
          date_of_birth: string | null
          gender: string | null
          marital_status: string | null
          nationality: string | null
          race: string | null
          religion: string | null
          short_name: string | null
          employee_no: string | null
          off_days: number[]
          old_ic_no: string | null
          passport_no: string | null
          home_phone: string | null
          address_line: string | null
          address_city: string | null
          address_state: string | null
          address_postcode: string | null
          perm_address_line: string | null
          perm_city: string | null
          perm_state: string | null
          perm_postcode: string | null
          spouse_name: string | null
          spouse_ic_no: string | null
          emergency_name: string | null
          emergency_phone: string | null
          emergency_relationship: string | null
          job_level: string | null
          education_background: string | null
          working_experience: string | null
          spouse_working: boolean | null
          children_count: number | null
          child_relief: number | null
          date_confirmed: string | null
          date_promoted: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          department?: string | null
          email?: string | null
          employment_type?: string
          full_name: string
          ic_passport_no?: string | null
          id?: string
          join_date?: string | null
          phone?: string | null
          position?: string | null
          resign_date?: string | null
          status?: string
          user_id?: string | null
          branch?: string | null
          date_of_birth?: string | null
          gender?: string | null
          marital_status?: string | null
          nationality?: string | null
          race?: string | null
          religion?: string | null
          short_name?: string | null
          employee_no?: string | null
          off_days?: number[]
          old_ic_no?: string | null
          passport_no?: string | null
          home_phone?: string | null
          address_line?: string | null
          address_city?: string | null
          address_state?: string | null
          address_postcode?: string | null
          perm_address_line?: string | null
          perm_city?: string | null
          perm_state?: string | null
          perm_postcode?: string | null
          spouse_name?: string | null
          spouse_ic_no?: string | null
          emergency_name?: string | null
          emergency_phone?: string | null
          emergency_relationship?: string | null
          job_level?: string | null
          education_background?: string | null
          working_experience?: string | null
          spouse_working?: boolean | null
          children_count?: number | null
          child_relief?: number | null
          date_confirmed?: string | null
          date_promoted?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          department?: string | null
          email?: string | null
          employment_type?: string
          full_name?: string
          ic_passport_no?: string | null
          id?: string
          join_date?: string | null
          phone?: string | null
          position?: string | null
          resign_date?: string | null
          status?: string
          user_id?: string | null
          branch?: string | null
          date_of_birth?: string | null
          gender?: string | null
          marital_status?: string | null
          nationality?: string | null
          race?: string | null
          religion?: string | null
          short_name?: string | null
          employee_no?: string | null
          off_days?: number[]
          old_ic_no?: string | null
          passport_no?: string | null
          home_phone?: string | null
          address_line?: string | null
          address_city?: string | null
          address_state?: string | null
          address_postcode?: string | null
          perm_address_line?: string | null
          perm_city?: string | null
          perm_state?: string | null
          perm_postcode?: string | null
          spouse_name?: string | null
          spouse_ic_no?: string | null
          emergency_name?: string | null
          emergency_phone?: string | null
          emergency_relationship?: string | null
          job_level?: string | null
          education_background?: string | null
          working_experience?: string | null
          spouse_working?: boolean | null
          children_count?: number | null
          child_relief?: number | null
          date_confirmed?: string | null
          date_promoted?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          company_id: string
          created_at: string
          id: string
          name: string
          total_quantity: number
          unit: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          name: string
          total_quantity?: number
          unit?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          total_quantity?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      event_budgets: {
        Row: {
          budget_additional_costs: number | null
          budget_direct_costs: number | null
          budget_revenue: number | null
          catering_event_id: string
          company_id: string
          id: string
          notes: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          budget_additional_costs?: number | null
          budget_direct_costs?: number | null
          budget_revenue?: number | null
          catering_event_id: string
          company_id: string
          id?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          budget_additional_costs?: number | null
          budget_direct_costs?: number | null
          budget_revenue?: number | null
          catering_event_id?: string
          company_id?: string
          id?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_budgets_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: true
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_budgets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_budgets_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_cost_entries: {
        Row: {
          amount: number
          catering_event_id: string
          company_id: string
          cost_basis: string
          cost_class: string
          cost_date: string
          cost_type: string
          created_at: string
          created_by: string | null
          description: string | null
          document_id: string | null
          id: string
          notes: string | null
          payment_status: string
          quantity: number | null
          reference_no: string | null
          supplier_invoice_id: string | null
          supplier_name: string | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          amount: number
          catering_event_id: string
          company_id: string
          cost_basis?: string
          cost_class: string
          cost_date: string
          cost_type: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_id?: string | null
          id?: string
          notes?: string | null
          payment_status?: string
          quantity?: number | null
          reference_no?: string | null
          supplier_invoice_id?: string | null
          supplier_name?: string | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          amount?: number
          catering_event_id?: string
          company_id?: string
          cost_basis?: string
          cost_class?: string
          cost_date?: string
          cost_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_id?: string | null
          id?: string
          notes?: string | null
          payment_status?: string
          quantity?: number | null
          reference_no?: string | null
          supplier_invoice_id?: string | null
          supplier_name?: string | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_cost_entries_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_cost_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_cost_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_cost_entries_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_cost_entries_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_cost_entries_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_costing: {
        Row: {
          catering_event_id: string
          company_id: string
          equipment_cost: number
          food_cost: number
          id: string
          ingredient_cost: number
          notes: string | null
          other_cost: number
          staff_cost: number
          transport_cost: number
          updated_at: string
        }
        Insert: {
          catering_event_id: string
          company_id: string
          equipment_cost?: number
          food_cost?: number
          id?: string
          ingredient_cost?: number
          notes?: string | null
          other_cost?: number
          staff_cost?: number
          transport_cost?: number
          updated_at?: string
        }
        Update: {
          catering_event_id?: string
          company_id?: string
          equipment_cost?: number
          food_cost?: number
          id?: string
          ingredient_cost?: number
          notes?: string | null
          other_cost?: number
          staff_cost?: number
          transport_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_costing_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: true
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_costing_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      event_equipment: {
        Row: {
          catering_event_id: string
          company_id: string
          created_at: string
          equipment_id: string
          id: string
          quantity_needed: number
        }
        Insert: {
          catering_event_id: string
          company_id: string
          created_at?: string
          equipment_id: string
          id?: string
          quantity_needed?: number
        }
        Update: {
          catering_event_id?: string
          company_id?: string
          created_at?: string
          equipment_id?: string
          id?: string
          quantity_needed?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_equipment_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_equipment_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_equipment_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
        ]
      }
      event_revenue_entries: {
        Row: {
          amount: number
          catering_event_id: string
          company_id: string
          created_at: string
          created_by: string | null
          customer_invoice_id: string | null
          description: string | null
          document_id: string | null
          entry_date: string
          entry_type: string
          id: string
          notes: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          amount: number
          catering_event_id: string
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_invoice_id?: string | null
          description?: string | null
          document_id?: string | null
          entry_date: string
          entry_type: string
          id?: string
          notes?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          amount?: number
          catering_event_id?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_invoice_id?: string | null
          description?: string | null
          document_id?: string | null
          entry_date?: string
          entry_type?: string
          id?: string
          notes?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_revenue_entries_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_revenue_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_revenue_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_revenue_entries_customer_invoice_id_fkey"
            columns: ["customer_invoice_id"]
            isOneToOne: false
            referencedRelation: "customer_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_revenue_entries_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_revenue_entries_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_staff: {
        Row: {
          catering_event_id: string
          company_id: string
          created_at: string
          employee_id: string
          id: string
          notes: string | null
          role: string
        }
        Insert: {
          catering_event_id: string
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          notes?: string | null
          role?: string
        }
        Update: {
          catering_event_id?: string
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          notes?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_staff_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_staff_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_staff_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      event_attendance: {
        Row: {
          attendance_date: string
          clock_in_check: string | null
          clock_in_distance_m: number | null
          clock_in_latitude: number | null
          clock_in_longitude: number | null
          clock_in_time: string | null
          clock_out_check: string | null
          clock_out_distance_m: number | null
          clock_out_latitude: number | null
          clock_out_longitude: number | null
          clock_out_time: string | null
          company_id: string
          created_at: string
          driver_profile_id: string | null
          event_id: string | null
          event_key: string
          event_location: string
          event_name: string
          ic_number: string | null
          id: string
          person_name: string
          site_id: string | null
          staff_key: string
          staff_type: string
          updated_at: string
        }
        Insert: {
          attendance_date: string
          clock_in_check?: string | null
          clock_in_distance_m?: number | null
          clock_in_latitude?: number | null
          clock_in_longitude?: number | null
          clock_in_time?: string | null
          clock_out_check?: string | null
          clock_out_distance_m?: number | null
          clock_out_latitude?: number | null
          clock_out_longitude?: number | null
          clock_out_time?: string | null
          company_id: string
          created_at?: string
          driver_profile_id?: string | null
          event_id?: string | null
          event_key: string
          event_location: string
          event_name: string
          ic_number?: string | null
          id?: string
          person_name: string
          site_id?: string | null
          staff_key: string
          staff_type: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          clock_in_check?: string | null
          clock_in_distance_m?: number | null
          clock_in_latitude?: number | null
          clock_in_longitude?: number | null
          clock_in_time?: string | null
          clock_out_check?: string | null
          clock_out_distance_m?: number | null
          clock_out_latitude?: number | null
          clock_out_longitude?: number | null
          clock_out_time?: string | null
          company_id?: string
          created_at?: string
          driver_profile_id?: string | null
          event_id?: string | null
          event_key?: string
          event_location?: string
          event_name?: string
          ic_number?: string | null
          id?: string
          person_name?: string
          site_id?: string | null
          staff_key?: string
          staff_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendance_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_driver_profile_id_fkey"
            columns: ["driver_profile_id"]
            isOneToOne: false
            referencedRelation: "driver_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "event_sites"
            referencedColumns: ["id"]
          },
        ]
      }
      event_sites: {
        Row: {
          company_id: string
          created_at: string
          id: string
          latitude: number
          location_key: string
          location_text: string
          longitude: number
          source: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          latitude: number
          location_key: string
          location_text: string
          longitude: number
          source?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          latitude?: number
          location_key?: string
          location_text?: string
          longitude?: number
          source?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_sites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_sites_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          autocount_invoice_no: string | null
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          department: string | null
          document_id: string | null
          expense_date: string
          id: string
          invoice_no: string | null
          note_type: string | null
          notes: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          autocount_invoice_no?: string | null
          category: string
          company_id: string
          created_at?: string
          created_by?: string | null
          department?: string | null
          document_id?: string | null
          expense_date: string
          id?: string
          invoice_no?: string | null
          note_type?: string | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          autocount_invoice_no?: string | null
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          department?: string | null
          document_id?: string | null
          expense_date?: string
          id?: string
          invoice_no?: string | null
          note_type?: string | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_payments: {
        Row: {
          account_id: string | null
          account_no: string | null
          amount: number
          approved_by: string | null
          bank_name: string | null
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          document_id: string | null
          due_date: string | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          paid_date: string | null
          paid_details_pending: boolean
          payee_name: string
          payment_of: string | null
          payment_reference: string | null
          period_month: string
          priority: string | null
          proof_document_id: string | null
          remarks: string | null
          status: string
          updated_at: string
          voucher_date: string | null
          receipt_sent_at: string | null
          receipt_sent_by: string | null
          utility_location: string | null
          utility_provider: string | null
          utility_type: string | null
          voucher_document_id: string | null
          voucher_number: string | null
        }
        Insert: {
          account_id?: string | null
          account_no?: string | null
          amount: number
          approved_by?: string | null
          bank_name?: string | null
          category: string
          company_id: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          paid_date?: string | null
          paid_details_pending?: boolean
          payee_name: string
          payment_of?: string | null
          payment_reference?: string | null
          period_month: string
          priority?: string | null
          proof_document_id?: string | null
          remarks?: string | null
          status?: string
          updated_at?: string
          voucher_date?: string | null
          receipt_sent_at?: string | null
          receipt_sent_by?: string | null
          utility_location?: string | null
          utility_provider?: string | null
          utility_type?: string | null
          voucher_document_id?: string | null
          voucher_number?: string | null
        }
        Update: {
          account_id?: string | null
          account_no?: string | null
          amount?: number
          approved_by?: string | null
          bank_name?: string | null
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          paid_date?: string | null
          paid_details_pending?: boolean
          payee_name?: string
          payment_of?: string | null
          payment_reference?: string | null
          period_month?: string
          priority?: string | null
          proof_document_id?: string | null
          remarks?: string | null
          status?: string
          updated_at?: string
          voucher_date?: string | null
          receipt_sent_at?: string | null
          receipt_sent_by?: string | null
          utility_location?: string | null
          utility_provider?: string | null
          utility_type?: string | null
          voucher_document_id?: string | null
          voucher_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "payment_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_proof_document_id_fkey"
            columns: ["proof_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_payments_voucher_document_id_fkey"
            columns: ["voucher_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredients: {
        Row: {
          category: string | null
          company_id: string
          created_at: string
          current_stock_qty: number
          id: string
          name: string
          preferred_supplier_id: string | null
          reorder_level: number
          unit_cost: number
          unit_of_measure: string | null
          updated_at: string
        }
        Insert: {
          category?: string | null
          company_id: string
          created_at?: string
          current_stock_qty?: number
          id?: string
          name: string
          preferred_supplier_id?: string | null
          reorder_level?: number
          unit_cost?: number
          unit_of_measure?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          company_id?: string
          created_at?: string
          current_stock_qty?: number
          id?: string
          name?: string
          preferred_supplier_id?: string | null
          reorder_level?: number
          unit_cost?: number
          unit_of_measure?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingredients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingredients_preferred_supplier_id_fkey"
            columns: ["preferred_supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_plan_tasks: {
        Row: {
          assigned_to: string | null
          catering_event_day_id: string | null
          catering_event_id: string
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          dish_name: string
          duration_is_estimate: boolean
          duration_minutes: number
          end_at: string
          id: string
          pax: number
          recipe_id: string | null
          sort_order: number
          start_at: string
          started_at: string | null
          status: string
        }
        Insert: {
          assigned_to?: string | null
          catering_event_day_id?: string | null
          catering_event_id: string
          company_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          dish_name: string
          duration_is_estimate?: boolean
          duration_minutes: number
          end_at: string
          id?: string
          pax: number
          recipe_id?: string | null
          sort_order?: number
          start_at: string
          started_at?: string | null
          status?: string
        }
        Update: {
          assigned_to?: string | null
          catering_event_day_id?: string | null
          catering_event_id?: string
          company_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          dish_name?: string
          duration_is_estimate?: boolean
          duration_minutes?: number
          end_at?: string
          id?: string
          pax?: number
          recipe_id?: string | null
          sort_order?: number
          start_at?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_plan_tasks_catering_event_day_id_fkey"
            columns: ["catering_event_day_id"]
            isOneToOne: false
            referencedRelation: "catering_event_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_plan_tasks_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_plan_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_plan_tasks_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          campaign_id: string | null
          company_id: string
          converted_customer_id: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          source: string
          status: string
        }
        Insert: {
          campaign_id?: string | null
          company_id: string
          converted_customer_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          source?: string
          status?: string
        }
        Update: {
          campaign_id?: string | null
          company_id?: string
          converted_customer_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_customer_id_fkey"
            columns: ["converted_customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          approval_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          days: number
          document_id: string | null
          employee_id: string
          end_date: string
          id: string
          leave_type: string
          leave_type_other: string | null
          reason: string | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          approval_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          days: number
          document_id?: string | null
          employee_id: string
          end_date: string
          id?: string
          leave_type: string
          leave_type_other?: string | null
          reason?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          approval_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          days?: number
          document_id?: string | null
          employee_id?: string
          end_date?: string
          id?: string
          leave_type?: string
          leave_type_other?: string | null
          reason?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_expenses: {
        Row: {
          amount: number
          campaign_id: string | null
          category: string
          company_id: string
          created_at: string
          created_by: string | null
          description: string
          document_id: string | null
          expense_date: string
          id: string
        }
        Insert: {
          amount: number
          campaign_id?: string | null
          category?: string
          company_id: string
          created_at?: string
          created_by?: string | null
          description: string
          document_id?: string | null
          expense_date: string
          id?: string
        }
        Update: {
          amount?: number
          campaign_id?: string | null
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          document_id?: string | null
          expense_date?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_expenses_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_expenses_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category: string
          company_id: string
          created_at: string
          id: string
          menu_id: string
          name: string
          price_per_pax: number | null
        }
        Insert: {
          category?: string
          company_id: string
          created_at?: string
          id?: string
          menu_id: string
          name: string
          price_per_pax?: number | null
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          id?: string
          menu_id?: string
          name?: string
          price_per_pax?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "menus"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_plan_categories: {
        Row: {
          code: string
          company_id: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          code: string
          company_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          code?: string
          company_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_plan_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_plan_dishes: {
        Row: {
          company_id: string
          created_at: string
          id: string
          meal_id: string
          name: string
          sort_order: number
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          meal_id: string
          name: string
          sort_order?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          meal_id?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_plan_dishes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_plan_dishes_meal_id_fkey"
            columns: ["meal_id"]
            isOneToOne: false
            referencedRelation: "menu_plan_meals"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_plan_ingredients: {
        Row: {
          base_pax: number
          base_quantity: number | null
          company_id: string
          created_at: string
          dish_id: string
          id: string
          name: string
          reference_pax: number | null
          reference_quantity: number | null
          remark: string | null
          sort_order: number
          unit: string | null
        }
        Insert: {
          base_pax: number
          base_quantity?: number | null
          company_id: string
          created_at?: string
          dish_id: string
          id?: string
          name: string
          reference_pax?: number | null
          reference_quantity?: number | null
          remark?: string | null
          sort_order?: number
          unit?: string | null
        }
        Update: {
          base_pax?: number
          base_quantity?: number | null
          company_id?: string
          created_at?: string
          dish_id?: string
          id?: string
          name?: string
          reference_pax?: number | null
          reference_quantity?: number | null
          remark?: string | null
          sort_order?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_plan_ingredients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_plan_ingredients_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "menu_plan_dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_plan_meals: {
        Row: {
          company_id: string
          created_at: string
          day_of_week: string | null
          id: string
          meal_time: string
          week_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          day_of_week?: string | null
          id?: string
          meal_time: string
          week_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          day_of_week?: string | null
          id?: string
          meal_time?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_plan_meals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_plan_meals_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "menu_plan_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_plan_weeks: {
        Row: {
          category_id: string
          company_id: string
          created_at: string
          id: string
          week_number: number
        }
        Insert: {
          category_id: string
          company_id: string
          created_at?: string
          id?: string
          week_number: number
        }
        Update: {
          category_id?: string
          company_id?: string
          created_at?: string
          id?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_plan_weeks_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_plan_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_plan_weeks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      menus: {
        Row: {
          company_id: string
          created_at: string
          description: string | null
          id: string
          name: string
        }
        Insert: {
          company_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "menus_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      breakdown_items: {
        Row: {
          amounts: (number | null)[]
          budget: number | null
          company_id: string
          id: string
          label: string
          line: string
          note: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
          year: number
        }
        Insert: {
          amounts?: (number | null)[]
          budget?: number | null
          company_id: string
          id?: string
          label: string
          line: string
          note?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          year: number
        }
        Update: {
          amounts?: (number | null)[]
          budget?: number | null
          company_id?: string
          id?: string
          label?: string
          line?: string
          note?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "breakdown_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breakdown_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_purchases: {
        Row: {
          company_id: string
          id: string
          month: number
          notes: string | null
          purchase_amount: number
          updated_at: string
          updated_by: string | null
          year: number
        }
        Insert: {
          company_id: string
          id?: string
          month: number
          notes?: string | null
          purchase_amount: number
          updated_at?: string
          updated_by?: string | null
          year: number
        }
        Update: {
          company_id?: string
          id?: string
          month?: number
          notes?: string | null
          purchase_amount?: number
          updated_at?: string
          updated_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "monthly_purchases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_purchases_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_sales: {
        Row: {
          company_id: string
          id: string
          month: number
          notes: string | null
          sales_amount: number
          sales_type: string
          updated_at: string
          updated_by: string | null
          year: number
        }
        Insert: {
          company_id: string
          id?: string
          month: number
          notes?: string | null
          sales_amount: number
          sales_type?: string
          updated_at?: string
          updated_by?: string | null
          year: number
        }
        Update: {
          company_id?: string
          id?: string
          month?: number
          notes?: string | null
          sales_amount?: number
          sales_type?: string
          updated_at?: string
          updated_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "monthly_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_sales_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operation_petty_cash_access: {
        Row: {
          can_see_all: boolean
          can_view_all: boolean
          created_at: string
          note: string | null
          user_id: string
        }
        Insert: {
          can_see_all?: boolean
          can_view_all?: boolean
          created_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          can_see_all?: boolean
          can_view_all?: boolean
          created_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      operation_petty_cash_holders: {
        Row: {
          created_at: string
          full_name: string
        }
        Insert: {
          created_at?: string
          full_name: string
        }
        Update: {
          created_at?: string
          full_name?: string
        }
        Relationships: []
      }
      operation_petty_cash: {
        Row: {
          amount: number
          autocount_invoice_no: string | null
          category: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          document_id: string | null
          extra_document_ids: string[]
          entry_date: string
          entry_type: string
          id: string
          invoice_no: string | null
          payment_method: string | null
          remarks: string | null
          person_name: string | null
          person_position: string | null
          shared_company_ids: string[]
          updated_at: string
        }
        Insert: {
          amount: number
          autocount_invoice_no?: string | null
          category?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_id?: string | null
          extra_document_ids?: string[]
          entry_date: string
          entry_type: string
          id?: string
          invoice_no?: string | null
          payment_method?: string | null
          remarks?: string | null
          person_name?: string | null
          person_position?: string | null
          shared_company_ids?: string[]
          updated_at?: string
        }
        Update: {
          amount?: number
          autocount_invoice_no?: string | null
          category?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_id?: string | null
          extra_document_ids?: string[]
          entry_date?: string
          entry_type?: string
          id?: string
          invoice_no?: string | null
          payment_method?: string | null
          remarks?: string | null
          person_name?: string | null
          person_position?: string | null
          shared_company_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operation_petty_cash_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operation_petty_cash_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operation_petty_cash_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      overtime_records: {
        Row: {
          approval_id: string | null
          approved_hours: number | null
          company_id: string
          created_at: string
          created_by: string | null
          document_id: string | null
          employee_id: string
          exceeds_limit: boolean
          hours: number
          id: string
          manager_remarks: string | null
          normal_working_hours: number | null
          ot_end_time: string | null
          ot_start_time: string | null
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
          work_date: string
        }
        Insert: {
          approval_id?: string | null
          approved_hours?: number | null
          company_id: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          employee_id: string
          exceeds_limit?: boolean
          hours: number
          id?: string
          manager_remarks?: string | null
          normal_working_hours?: number | null
          ot_end_time?: string | null
          ot_start_time?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          work_date: string
        }
        Update: {
          approval_id?: string | null
          approved_hours?: number | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          employee_id?: string
          exceeds_limit?: boolean
          hours?: number
          id?: string
          manager_remarks?: string | null
          normal_working_hours?: number | null
          ot_end_time?: string | null
          ot_start_time?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "overtime_records_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "overtime_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "overtime_records_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "overtime_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "overtime_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "overtime_records_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      package_menu_items: {
        Row: {
          company_id: string
          id: string
          item_name: string
          meal_type: string
          package_menu_id: string
          sort_order: number
        }
        Insert: {
          company_id: string
          id?: string
          item_name: string
          meal_type: string
          package_menu_id: string
          sort_order?: number
        }
        Update: {
          company_id?: string
          id?: string
          item_name?: string
          meal_type?: string
          package_menu_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "package_menu_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_menu_items_package_menu_id_fkey"
            columns: ["package_menu_id"]
            isOneToOne: false
            referencedRelation: "package_menus"
            referencedColumns: ["id"]
          },
        ]
      }
      package_menus: {
        Row: {
          company_id: string
          created_at: string
          id: string
          included_items: string | null
          is_active: boolean
          minimum_pax: number
          name: string
          price_per_pax: number
          special_requirements: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          included_items?: string | null
          is_active?: boolean
          minimum_pax?: number
          name: string
          price_per_pax?: number
          special_requirements?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          included_items?: string | null
          is_active?: boolean
          minimum_pax?: number
          name?: string
          price_per_pax?: number
          special_requirements?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "package_menus_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_accounts: {
        Row: {
          account_no: string | null
          bank_name: string | null
          category: string
          company_id: string
          created_at: string
          default_due_day: number | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          provider: string | null
          updated_at: string
          utility_type: string | null
        }
        Insert: {
          account_no?: string | null
          bank_name?: string | null
          category: string
          company_id: string
          created_at?: string
          default_due_day?: number | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          provider?: string | null
          updated_at?: string
          utility_type?: string | null
        }
        Update: {
          account_no?: string | null
          bank_name?: string | null
          category?: string
          company_id?: string
          created_at?: string
          default_due_day?: number | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          provider?: string | null
          updated_at?: string
          utility_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_accounts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_proof_submissions: {
        Row: {
          edited_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          edit_token_hash: string | null
          edited_at: string | null
          amount: number | null
          company_id: string
          created_at: string
          customer_invoice_id: string | null
          id: string
          invoice_number: string
          payment_date: string
          payment_method: string
          proof_filename: string | null
          proof_mime: string | null
          proof_path: string | null
          reference: string | null
          remarks: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sales_agent: string
          status: string
          updated_at: string
        }
        Insert: {
          edited_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          edit_token_hash?: string | null
          edited_at?: string | null
          amount?: number | null
          company_id: string
          created_at?: string
          customer_invoice_id?: string | null
          id?: string
          invoice_number: string
          payment_date: string
          payment_method: string
          proof_filename?: string | null
          proof_mime?: string | null
          proof_path?: string | null
          reference?: string | null
          remarks?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_agent: string
          status?: string
          updated_at?: string
        }
        Update: {
          edited_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          edit_token_hash?: string | null
          edited_at?: string | null
          amount?: number | null
          company_id?: string
          created_at?: string
          customer_invoice_id?: string | null
          id?: string
          invoice_number?: string
          payment_date?: string
          payment_method?: string
          proof_filename?: string | null
          proof_mime?: string | null
          proof_path?: string
          reference?: string | null
          remarks?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_agent?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_proof_submissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proof_submissions_customer_invoice_id_fkey"
            columns: ["customer_invoice_id"]
            isOneToOne: false
            referencedRelation: "customer_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proof_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bulletin_posts: {
        Row: {
          body: string
          category: string
          company_id: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          expires_on: string | null
          id: string
          pinned: boolean
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          category?: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          expires_on?: string | null
          id?: string
          pinned?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          category?: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          expires_on?: string | null
          id?: string
          pinned?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bulletin_posts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_records: {
        Row: {
          company_id: string
          created_at: string
          deductions: number
          employee_id: string
          gross_pay: number
          id: string
          net_pay: number
          pay_period_end: string
          pay_period_start: string
          payslip_document_id: string | null
          status: string
          paid_on: string | null
          payment_method: string | null
          payment_reference: string | null
          paid_by: string | null
          remarks: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          deductions?: number
          employee_id: string
          gross_pay: number
          id?: string
          net_pay: number
          pay_period_end: string
          pay_period_start: string
          payslip_document_id?: string | null
          status?: string
          paid_on?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          paid_by?: string | null
          remarks?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          deductions?: number
          employee_id?: string
          gross_pay?: number
          id?: string
          net_pay?: number
          pay_period_end?: string
          pay_period_start?: string
          payslip_document_id?: string | null
          status?: string
          paid_on?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          paid_by?: string | null
          remarks?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_records_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_records_payslip_document_id_fkey"
            columns: ["payslip_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      petty_cash_transactions: {
        Row: {
          amount: number
          autocount_invoice_no: string | null
          category: string | null
          claim_payment_method: string | null
          claimant_department: string | null
          claimant_employee_id: string | null
          claimant_name: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          document_id: string | null
          extra_document_ids: string[]
          id: string
          invoice_no: string | null
          paid_by: string | null
          payment_method: string | null
          remarks: string | null
          payment_date: string | null
          payment_reference: string | null
          payment_remarks: string | null
          payment_status: string
          transaction_date: string
          type: string
          person_name: string | null
          person_position: string | null
          shared_company_ids: string[]
          updated_at: string
        }
        Insert: {
          amount: number
          autocount_invoice_no?: string | null
          category?: string | null
          claim_payment_method?: string | null
          claimant_department?: string | null
          claimant_employee_id?: string | null
          claimant_name?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_id?: string | null
          extra_document_ids?: string[]
          id?: string
          invoice_no?: string | null
          paid_by?: string | null
          payment_method?: string | null
          remarks?: string | null
          payment_date?: string | null
          payment_reference?: string | null
          payment_remarks?: string | null
          payment_status?: string
          transaction_date: string
          type: string
          person_name?: string | null
          person_position?: string | null
          shared_company_ids?: string[]
          updated_at?: string
        }
        Update: {
          amount?: number
          autocount_invoice_no?: string | null
          category?: string | null
          claim_payment_method?: string | null
          claimant_department?: string | null
          claimant_employee_id?: string | null
          claimant_name?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          document_id?: string | null
          extra_document_ids?: string[]
          id?: string
          invoice_no?: string | null
          paid_by?: string | null
          payment_method?: string | null
          remarks?: string | null
          payment_date?: string | null
          payment_reference?: string | null
          payment_remarks?: string | null
          payment_status?: string
          transaction_date?: string
          type?: string
          person_name?: string | null
          person_position?: string | null
          shared_company_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "petty_cash_transactions_claimant_employee_id_fkey"
            columns: ["claimant_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "petty_cash_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "petty_cash_transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "petty_cash_transactions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      procurement_requests: {
        Row: {
          approval_id: string | null
          company_id: string
          created_at: string
          department: string | null
          estimated_cost: number | null
          id: string
          item_name: string
          purchase_order_id: string | null
          quantity: number
          reason: string | null
          requester_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approval_id?: string | null
          company_id: string
          created_at?: string
          department?: string | null
          estimated_cost?: number | null
          id?: string
          item_name: string
          purchase_order_id?: string | null
          quantity?: number
          reason?: string | null
          requester_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approval_id?: string | null
          company_id?: string
          created_at?: string
          department?: string | null
          estimated_cost?: number | null
          id?: string
          item_name?: string
          purchase_order_id?: string | null
          quantity?: number
          reason?: string | null
          requester_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "procurement_requests_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procurement_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procurement_requests_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procurement_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      production_orders: {
        Row: {
          assigned_staff: string | null
          catering_event_day_id: string | null
          catering_event_id: string | null
          company_id: string
          created_at: string
          id: string
          menu_plan_dish_id: string | null
          notes: string | null
          pax_count: number | null
          planned_date: string | null
          prep_time_minutes: number | null
          recipe_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_staff?: string | null
          catering_event_day_id?: string | null
          catering_event_id?: string | null
          company_id: string
          created_at?: string
          id?: string
          menu_plan_dish_id?: string | null
          notes?: string | null
          pax_count?: number | null
          planned_date?: string | null
          prep_time_minutes?: number | null
          recipe_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_staff?: string | null
          catering_event_day_id?: string | null
          catering_event_id?: string | null
          company_id?: string
          created_at?: string
          id?: string
          menu_plan_dish_id?: string | null
          notes?: string | null
          pax_count?: number | null
          planned_date?: string | null
          prep_time_minutes?: number | null
          recipe_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_orders_catering_event_day_id_fkey"
            columns: ["catering_event_day_id"]
            isOneToOne: false
            referencedRelation: "catering_event_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_menu_plan_dish_id_fkey"
            columns: ["menu_plan_dish_id"]
            isOneToOne: false
            referencedRelation: "menu_plan_dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_orders_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_notifications: {
        Row: {
          body: string | null
          company_id: string | null
          created_at: string
          href: string | null
          id: string
          item_id: string
          item_type: string
          period_key: string
          read_at: string | null
          severity: string
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          company_id?: string | null
          created_at?: string
          href?: string | null
          id?: string
          item_id: string
          item_type: string
          period_key: string
          read_at?: string | null
          severity?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          company_id?: string | null
          created_at?: string
          href?: string | null
          id?: string
          item_id?: string
          item_type?: string
          period_key?: string
          read_at?: string | null
          severity?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_reminder_settings: {
        Row: {
          days_before: number[]
          last_synced_at: string | null
          remind_after_deadline: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          days_before?: number[]
          last_synced_at?: string | null
          remind_after_deadline?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          days_before?: number[]
          last_synced_at?: string | null
          remind_after_deadline?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_reminder_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_tasks: {
        Row: {
          company_id: string
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          department: string | null
          description: string | null
          document_id: string | null
          due_at: string | null
          id: string
          priority: string
          reminder_at: string | null
          responsible_id: string | null
          start_date: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          company_id: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          document_id?: string | null
          due_at?: string | null
          id?: string
          priority?: string
          reminder_at?: string | null
          responsible_id?: string | null
          start_date?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          description?: string | null
          document_id?: string | null
          due_at?: string | null
          id?: string
          priority?: string
          reminder_at?: string | null
          responsible_id?: string | null
          start_date?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_tasks_responsible_id_fkey"
            columns: ["responsible_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          can_view_main_dashboard: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          language: string | null
          username: string | null
        }
        Insert: {
          can_view_main_dashboard?: boolean
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          language?: string | null
          username?: string | null
        }
        Update: {
          can_view_main_dashboard?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          language?: string | null
          username?: string | null
        }
        Relationships: []
      }
      promotions: {
        Row: {
          campaign_id: string | null
          code: string | null
          company_id: string
          created_at: string
          discount_type: string
          discount_value: number
          end_date: string
          id: string
          start_date: string
          status: string
          title: string
        }
        Insert: {
          campaign_id?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          discount_type?: string
          discount_value: number
          end_date: string
          id?: string
          start_date: string
          status?: string
          title: string
        }
        Update: {
          campaign_id?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          end_date?: string
          id?: string
          start_date?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_list_items: {
        Row: {
          breakdown: Json
          calculated_quantity: number | null
          company_id: string
          final_quantity: number | null
          flags: string[]
          id: string
          ingredient_name: string
          purchase_list_id: string
          purchase_order_id: string | null
          remark: string | null
          rounding_note: string | null
          sort_order: number
          status: string
          stock_available: number | null
          stock_status: string
          supplier: string | null
          unit: string | null
          updated_at: string
        }
        Insert: {
          breakdown?: Json
          calculated_quantity?: number | null
          company_id: string
          final_quantity?: number | null
          flags?: string[]
          id?: string
          ingredient_name: string
          purchase_list_id: string
          purchase_order_id?: string | null
          remark?: string | null
          rounding_note?: string | null
          sort_order?: number
          status?: string
          stock_available?: number | null
          stock_status?: string
          supplier?: string | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          breakdown?: Json
          calculated_quantity?: number | null
          company_id?: string
          final_quantity?: number | null
          flags?: string[]
          id?: string
          ingredient_name?: string
          purchase_list_id?: string
          purchase_order_id?: string | null
          remark?: string | null
          rounding_note?: string | null
          sort_order?: number
          status?: string
          stock_available?: number | null
          stock_status?: string
          supplier?: string | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_list_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_list_items_purchase_list_id_fkey"
            columns: ["purchase_list_id"]
            isOneToOne: false
            referencedRelation: "purchase_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_list_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_list_menus: {
        Row: {
          company_id: string
          group_label: string | null
          id: string
          menu_label: string
          purchase_list_id: string
          sort_order: number
          source_id: string
          source_type: string
        }
        Insert: {
          company_id: string
          group_label?: string | null
          id?: string
          menu_label: string
          purchase_list_id: string
          sort_order?: number
          source_id: string
          source_type: string
        }
        Update: {
          company_id?: string
          group_label?: string | null
          id?: string
          menu_label?: string
          purchase_list_id?: string
          sort_order?: number
          source_id?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_list_menus_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_list_menus_purchase_list_id_fkey"
            columns: ["purchase_list_id"]
            isOneToOne: false
            referencedRelation: "purchase_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_lists: {
        Row: {
          catering_event_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_name: string | null
          event_date: string | null
          event_name: string
          id: string
          meal_session: string | null
          meal_sessions: string[]
          menu_category: string | null
          notes: string | null
          required_pax: number
          updated_at: string
          week_numbers: number[]
        }
        Insert: {
          catering_event_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          event_date?: string | null
          event_name: string
          id?: string
          meal_session?: string | null
          meal_sessions?: string[]
          menu_category?: string | null
          notes?: string | null
          required_pax: number
          updated_at?: string
          week_numbers?: number[]
        }
        Update: {
          catering_event_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          event_date?: string | null
          event_name?: string
          id?: string
          meal_session?: string | null
          meal_sessions?: string[]
          menu_category?: string | null
          notes?: string | null
          required_pax?: number
          updated_at?: string
          week_numbers?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "purchase_lists_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lists_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_lists_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          id: string
          item_name: string
          line_total: number
          purchase_order_id: string
          quantity: number
          unit: string | null
          unit_price: number
        }
        Insert: {
          id?: string
          item_name: string
          line_total: number
          purchase_order_id: string
          quantity?: number
          unit?: string | null
          unit_price: number
        }
        Update: {
          id?: string
          item_name?: string
          line_total?: number
          purchase_order_id?: string
          quantity?: number
          unit?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredient_supplier_matches: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          ingredient_key: string
          ingredient_name: string
          item_description: string
          supplier_id: string
          uom: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          ingredient_key: string
          ingredient_name: string
          item_description: string
          supplier_id: string
          uom?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          ingredient_key?: string
          ingredient_name?: string
          item_description?: string
          supplier_id?: string
          uom?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_orders: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          order_date: string
          po_number: string
          source_events: string | null
          status: string
          supplier_id: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          order_date: string
          po_number: string
          source_events?: string | null
          status?: string
          supplier_id: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          order_date?: string
          po_number?: string
          source_events?: string | null
          status?: string
          supplier_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_requests: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          document_id: string | null
          id: string
          ingredient_id: string
          notes: string | null
          production_order_id: string | null
          quantity_requested: number
          required_date: string | null
          status: string
          supplier_id: string | null
          unit: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          ingredient_id: string
          notes?: string | null
          production_order_id?: string | null
          quantity_requested: number
          required_date?: string | null
          status?: string
          supplier_id?: string | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          ingredient_id?: string
          notes?: string | null
          production_order_id?: string | null
          quantity_requested?: number
          required_date?: string | null
          status?: string
          supplier_id?: string | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_production_order_id_fkey"
            columns: ["production_order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_items: {
        Row: {
          discount_percent: number
          id: string
          item_name: string
          line_total: number
          quantity: number
          quotation_id: string
          sort_order: number
          unit_price: number
        }
        Insert: {
          discount_percent?: number
          id?: string
          item_name: string
          line_total: number
          quantity?: number
          quotation_id: string
          sort_order?: number
          unit_price: number
        }
        Update: {
          discount_percent?: number
          id?: string
          item_name?: string
          line_total?: number
          quantity?: number
          quotation_id?: string
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_request_access: {
        Row: { created_at: string; note: string | null; user_id: string }
        Insert: { created_at?: string; note?: string | null; user_id: string }
        Update: { created_at?: string; note?: string | null; user_id?: string }
        Relationships: []
      }
      quotation_request_files: {
        Row: { created_at: string; file_name: string; id: string; mime_type: string | null; request_id: string; size_bytes: number | null; storage_path: string }
        Insert: { created_at?: string; file_name: string; id?: string; mime_type?: string | null; request_id: string; size_bytes?: number | null; storage_path: string }
        Update: { created_at?: string; file_name?: string; id?: string; mime_type?: string | null; request_id?: string; size_bytes?: number | null; storage_path?: string }
        Relationships: [
          {
            foreignKeyName: "quotation_request_files_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "quotation_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_request_history: {
        Row: { changed_at: string; changed_by: string | null; field: string; id: string; new_value: string | null; old_value: string | null; request_id: string }
        Insert: { changed_at?: string; changed_by?: string | null; field: string; id?: string; new_value?: string | null; old_value?: string | null; request_id: string }
        Update: { changed_at?: string; changed_by?: string | null; field?: string; id?: string; new_value?: string | null; old_value?: string | null; request_id?: string }
        Relationships: [
          {
            foreignKeyName: "quotation_request_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "quotation_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_request_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_request_notes: {
        Row: { body: string; created_at: string; created_by: string | null; id: string; request_id: string; updated_at: string | null; updated_by: string | null }
        Insert: { body: string; created_at?: string; created_by?: string | null; id?: string; request_id: string; updated_at?: string | null; updated_by?: string | null }
        Update: { body?: string; created_at?: string; created_by?: string | null; id?: string; request_id?: string; updated_at?: string | null; updated_by?: string | null }
        Relationships: [
          {
            foreignKeyName: "quotation_request_notes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "quotation_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_request_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_requests: {
        Row: {
          contact_email: string | null
          company_address: string | null
          event_address: string | null
          requirements: Json
          request_code: string | null
          tracking_status: string
          autocount_quotation_no: string | null
          autocount_invoice_no: string | null
          quotation_prepared_on: string | null
          sent_to_customer_on: string | null
          customer_response_on: string | null
          follow_up_on: string | null
          handled_by: string | null
          updated_at: string | null
          updated_by: string | null
          catering_event_id: string | null
          catering_setup: string | null
          company_id: string
          created_at: string
          customer_name: string
          days: Json
          event_name: string
          event_type: string
          extra_items: Json
          id: string
          kitchen_setup: string | null
          location: string | null
          pic_name: string | null
          pic_phone: string | null
          quotation_id: string | null
          remarks: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sales_agent: string
          second_choice: Json | null
          additional: Json | null
          status: string
        }
        Insert: {
          contact_email?: string | null
          company_address?: string | null
          event_address?: string | null
          requirements?: Json
          request_code?: string | null
          tracking_status?: string
          autocount_quotation_no?: string | null
          autocount_invoice_no?: string | null
          quotation_prepared_on?: string | null
          sent_to_customer_on?: string | null
          customer_response_on?: string | null
          follow_up_on?: string | null
          handled_by?: string | null
          updated_at?: string | null
          updated_by?: string | null
          catering_event_id?: string | null
          catering_setup?: string | null
          company_id: string
          created_at?: string
          customer_name: string
          days: Json
          event_name: string
          event_type?: string
          extra_items?: Json
          id?: string
          kitchen_setup?: string | null
          location?: string | null
          pic_name?: string | null
          pic_phone?: string | null
          quotation_id?: string | null
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_agent: string
          second_choice?: Json | null
          additional?: Json | null
          status?: string
        }
        Update: {
          contact_email?: string | null
          company_address?: string | null
          event_address?: string | null
          requirements?: Json
          request_code?: string | null
          tracking_status?: string
          autocount_quotation_no?: string | null
          autocount_invoice_no?: string | null
          quotation_prepared_on?: string | null
          sent_to_customer_on?: string | null
          customer_response_on?: string | null
          follow_up_on?: string | null
          handled_by?: string | null
          updated_at?: string | null
          updated_by?: string | null
          catering_event_id?: string | null
          catering_setup?: string | null
          company_id?: string
          created_at?: string
          customer_name?: string
          days?: Json
          event_name?: string
          event_type?: string
          extra_items?: Json
          id?: string
          kitchen_setup?: string | null
          location?: string | null
          pic_name?: string | null
          pic_phone?: string | null
          quotation_id?: string | null
          remarks?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_agent?: string
          second_choice?: Json | null
          additional?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotation_requests_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_requests_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_requests_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          catering_event_id: string
          company_id: string
          created_at: string
          id: string
          payment_status: string
          quotation_number: string
          status: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          catering_event_id: string
          company_id: string
          created_at?: string
          id?: string
          payment_status?: string
          quotation_number: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          catering_event_id?: string
          company_id?: string
          created_at?: string
          id?: string
          payment_status?: string
          quotation_number?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotations_catering_event_id_fkey"
            columns: ["catering_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          id: string
          ingredient_id: string
          quantity_per_yield: number
          recipe_id: string
          unit: string | null
        }
        Insert: {
          id?: string
          ingredient_id: string
          quantity_per_yield: number
          recipe_id: string
          unit?: string | null
        }
        Update: {
          id?: string
          ingredient_id?: string
          quantity_per_yield?: number
          recipe_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          company_id: string
          created_at: string
          id: string
          instructions: string | null
          menu_item_id: string | null
          name: string
          updated_at: string
          yield_pax: number
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          instructions?: string | null
          menu_item_id?: string | null
          name: string
          updated_at?: string
          yield_pax?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          instructions?: string | null
          menu_item_id?: string | null
          name?: string
          updated_at?: string
          yield_pax?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          document_id: string | null
          id: string
          ingredient_id: string
          movement_type: string
          notes: string | null
          quantity: number
          reference_id: string | null
          reference_type: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          ingredient_id: string
          movement_type: string
          notes?: string | null
          quantity: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          ingredient_id?: string
          movement_type?: string
          notes?: string | null
          quantity?: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_purchase_lines: {
        Row: {
          company_id: string
          created_at: string
          description: string
          doc_date: string
          doc_no: string
          id: string
          item_code: string | null
          line_amount: number
          line_no: number
          quantity: number
          source: string | null
          supplier_id: string
          unit_price: number
          uom: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          description: string
          doc_date: string
          doc_no: string
          id?: string
          item_code?: string | null
          line_amount: number
          line_no: number
          quantity: number
          source?: string | null
          supplier_id: string
          unit_price: number
          uom?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string
          doc_date?: string
          doc_no?: string
          id?: string
          item_code?: string | null
          line_amount?: number
          line_no?: number
          quantity?: number
          source?: string | null
          supplier_id?: string
          unit_price?: number
          uom?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_purchase_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_purchase_lines_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_items: {
        Row: {
          discount: number | null
          id: string
          item_code: string | null
          item_name: string
          line_total: number
          quantity: number
          supplier_invoice_id: string
          unit_price: number
          uom: string | null
        }
        Insert: {
          discount?: number | null
          id?: string
          item_code?: string | null
          item_name: string
          line_total: number
          quantity?: number
          supplier_invoice_id: string
          unit_price: number
          uom?: string | null
        }
        Update: {
          discount?: number | null
          id?: string
          item_code?: string | null
          item_name?: string
          line_total?: number
          quantity?: number
          supplier_invoice_id?: string
          unit_price?: number
          uom?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_items_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoices: {
        Row: {
          amount: number
          autocount_invoice_no: string | null
          remarks: string | null
          company_id: string
          created_at: string
          department: string | null
          document_id: string | null
          due_date: string
          id: string
          invoice_date: string
          invoice_number: string
          purchase_order_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          supplier_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          autocount_invoice_no?: string | null
          remarks?: string | null
          company_id: string
          created_at?: string
          department?: string | null
          document_id?: string | null
          due_date: string
          id?: string
          invoice_date: string
          invoice_number: string
          purchase_order_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          supplier_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          autocount_invoice_no?: string | null
          remarks?: string | null
          company_id?: string
          created_at?: string
          department?: string | null
          document_id?: string | null
          due_date?: string
          id?: string
          invoice_date?: string
          invoice_number?: string
          purchase_order_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoices_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoices_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          approval_id: string | null
          company_id: string
          created_at: string
          id: string
          payment_date: string | null
          payment_method: string | null
          receipt_document_id: string | null
          reference_number: string | null
          requested_by: string | null
          status: string
          supplier_invoice_id: string | null
          updated_at: string
          confirmed_at: string | null
          confirmed_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          finance_payment_id: string | null
          notes: string | null
          processing_at: string | null
          processing_by: string | null
        }
        Insert: {
          amount: number
          approval_id?: string | null
          company_id: string
          created_at?: string
          id?: string
          payment_date?: string | null
          payment_method?: string | null
          receipt_document_id?: string | null
          reference_number?: string | null
          requested_by?: string | null
          status?: string
          supplier_invoice_id?: string | null
          updated_at?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          finance_payment_id?: string | null
          notes?: string | null
          processing_at?: string | null
          processing_by?: string | null
        }
        Update: {
          amount?: number
          approval_id?: string | null
          company_id?: string
          created_at?: string
          id?: string
          payment_date?: string | null
          payment_method?: string | null
          receipt_document_id?: string | null
          reference_number?: string | null
          requested_by?: string | null
          status?: string
          supplier_invoice_id?: string | null
          updated_at?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          finance_payment_id?: string | null
          notes?: string | null
          processing_at?: string | null
          processing_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_receipt_document_id_fkey"
            columns: ["receipt_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_finance_payment_id_fkey"
            columns: ["finance_payment_id"]
            isOneToOne: false
            referencedRelation: "finance_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payment_controls: {
        Row: {
          company_id: string
          hold_at: string | null
          hold_by: string | null
          hold_reason: string | null
          hold_status: string | null
          id: string
          is_urgent: boolean
          notes: string | null
          ops_alert_at: string | null
          ops_alert_by: string | null
          ops_alert_event_id: string | null
          ops_alert_note: string | null
          ops_alert_type: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          payable_id: string
          payable_type: string
          priority_override: string | null
          updated_at: string
          urgent_reason: string | null
          verified_amount: number | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          company_id: string
          hold_at?: string | null
          hold_by?: string | null
          hold_reason?: string | null
          hold_status?: string | null
          id?: string
          is_urgent?: boolean
          notes?: string | null
          ops_alert_at?: string | null
          ops_alert_by?: string | null
          ops_alert_event_id?: string | null
          ops_alert_note?: string | null
          ops_alert_type?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          payable_id: string
          payable_type: string
          priority_override?: string | null
          updated_at?: string
          urgent_reason?: string | null
          verified_amount?: number | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          company_id?: string
          hold_at?: string | null
          hold_by?: string | null
          hold_reason?: string | null
          hold_status?: string | null
          id?: string
          is_urgent?: boolean
          notes?: string | null
          ops_alert_at?: string | null
          ops_alert_by?: string | null
          ops_alert_event_id?: string | null
          ops_alert_note?: string | null
          ops_alert_type?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          payable_id?: string
          payable_type?: string
          priority_override?: string | null
          updated_at?: string
          urgent_reason?: string | null
          verified_amount?: number | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payment_controls_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_controls_hold_by_fkey"
            columns: ["hold_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_controls_ops_alert_by_fkey"
            columns: ["ops_alert_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_controls_ops_alert_event_id_fkey"
            columns: ["ops_alert_event_id"]
            isOneToOne: false
            referencedRelation: "catering_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_controls_override_by_fkey"
            columns: ["override_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payment_controls_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_note_items: {
        Row: { id: string; supplier_note_id: string; item_code: string | null; item_name: string; quantity: number; uom: string | null; unit_price: number; line_total: number }
        Insert: { id?: string; supplier_note_id: string; item_code?: string | null; item_name: string; quantity?: number; uom?: string | null; unit_price?: number; line_total?: number }
        Update: { id?: string; supplier_note_id?: string; item_code?: string | null; item_name?: string; quantity?: number; uom?: string | null; unit_price?: number; line_total?: number }
        Relationships: [{ foreignKeyName: "supplier_note_items_supplier_note_id_fkey"; columns: ["supplier_note_id"]; isOneToOne: false; referencedRelation: "supplier_notes"; referencedColumns: ["id"] }]
      }
      supplier_notes: {
        Row: { id: string; company_id: string; supplier_id: string; note_type: string; note_number: string; note_date: string; supplier_invoice_id: string | null; reason: string | null; amount: number; created_by: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; company_id: string; supplier_id: string; note_type: string; note_number: string; note_date: string; supplier_invoice_id?: string | null; reason?: string | null; amount?: number; created_by?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; company_id?: string; supplier_id?: string; note_type?: string; note_number?: string; note_date?: string; supplier_invoice_id?: string | null; reason?: string | null; amount?: number; created_by?: string | null; created_at?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "supplier_notes_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_notes_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "suppliers"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_notes_supplier_invoice_id_fkey"; columns: ["supplier_invoice_id"]; isOneToOne: false; referencedRelation: "supplier_invoices"; referencedColumns: ["id"] },
        ]
      }
      supplier_pv_allocations: {
        Row: { id: string; pv_draft_id: string; company_id: string; supplier_invoice_id: string; invoice_amount: number; outstanding_at_draft: number; amount: number; over_authorised: boolean; over_reason: string | null; over_authorised_by: string | null; over_authorised_at: string | null; supplier_payment_id: string | null; created_at: string }
        Insert: { id?: string; pv_draft_id: string; company_id: string; supplier_invoice_id: string; invoice_amount: number; outstanding_at_draft: number; amount: number; over_authorised?: boolean; over_reason?: string | null; over_authorised_by?: string | null; over_authorised_at?: string | null; supplier_payment_id?: string | null; created_at?: string }
        Update: { id?: string; pv_draft_id?: string; company_id?: string; supplier_invoice_id?: string; invoice_amount?: number; outstanding_at_draft?: number; amount?: number; over_authorised?: boolean; over_reason?: string | null; over_authorised_by?: string | null; over_authorised_at?: string | null; supplier_payment_id?: string | null; created_at?: string }
        Relationships: [
          { foreignKeyName: "supplier_pv_allocations_pv_draft_id_fkey"; columns: ["pv_draft_id"]; isOneToOne: false; referencedRelation: "supplier_pv_drafts"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_pv_allocations_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_pv_allocations_supplier_invoice_id_fkey"; columns: ["supplier_invoice_id"]; isOneToOne: false; referencedRelation: "supplier_invoices"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_pv_allocations_supplier_payment_id_fkey"; columns: ["supplier_payment_id"]; isOneToOne: false; referencedRelation: "supplier_payments"; referencedColumns: ["id"] },
        ]
      }
      supplier_pv_drafts: {
        Row: { id: string; company_id: string; supplier_id: string; reconciliation_id: string; status: string; period_month: string; total: number; remarks: string | null; finance_payment_id: string | null; voucher_number: string | null; prepared_by: string | null; prepared_at: string; submitted_by: string | null; submitted_at: string | null; approved_by: string | null; approved_at: string | null; rejected_by: string | null; rejected_at: string | null; rejection_note: string | null; paid_date: string | null; payment_reference: string | null; paid_recorded_by: string | null; paid_recorded_at: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; company_id: string; supplier_id: string; reconciliation_id: string; status?: string; period_month: string; total?: number; remarks?: string | null; finance_payment_id?: string | null; voucher_number?: string | null; prepared_by?: string | null; prepared_at?: string; submitted_by?: string | null; submitted_at?: string | null; approved_by?: string | null; approved_at?: string | null; rejected_by?: string | null; rejected_at?: string | null; rejection_note?: string | null; paid_date?: string | null; payment_reference?: string | null; paid_recorded_by?: string | null; paid_recorded_at?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; company_id?: string; supplier_id?: string; reconciliation_id?: string; status?: string; period_month?: string; total?: number; remarks?: string | null; finance_payment_id?: string | null; voucher_number?: string | null; prepared_by?: string | null; prepared_at?: string; submitted_by?: string | null; submitted_at?: string | null; approved_by?: string | null; approved_at?: string | null; rejected_by?: string | null; rejected_at?: string | null; rejection_note?: string | null; paid_date?: string | null; payment_reference?: string | null; paid_recorded_by?: string | null; paid_recorded_at?: string | null; created_at?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "supplier_pv_drafts_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_pv_drafts_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "suppliers"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_pv_drafts_reconciliation_id_fkey"; columns: ["reconciliation_id"]; isOneToOne: false; referencedRelation: "supplier_soa_reconciliations"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_pv_drafts_finance_payment_id_fkey"; columns: ["finance_payment_id"]; isOneToOne: false; referencedRelation: "finance_payments"; referencedColumns: ["id"] },
        ]
      }
      supplier_soa_recon_lines: {
        Row: { id: string; reconciliation_id: string; company_id: string; source: string; line_no: number | null; line_date: string | null; date_text: string | null; line_type: string; reference: string | null; description: string | null; debit: number | null; credit: number | null; amount: number; balance: number | null; page: string | null; status: string; match_method: string | null; match_confirmed: boolean; matched_table: string | null; matched_id: string | null; matched_ref: string | null; matched_date: string | null; matched_amount: number | null; suggestions: Json | null; likely_cause: string | null; resolution: string | null; resolved_by: string | null; resolved_at: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; reconciliation_id: string; company_id: string; source: string; line_no?: number | null; line_date?: string | null; date_text?: string | null; line_type?: string; reference?: string | null; description?: string | null; debit?: number | null; credit?: number | null; amount?: number; balance?: number | null; page?: string | null; status?: string; match_method?: string | null; match_confirmed?: boolean; matched_table?: string | null; matched_id?: string | null; matched_ref?: string | null; matched_date?: string | null; matched_amount?: number | null; suggestions?: Json | null; likely_cause?: string | null; resolution?: string | null; resolved_by?: string | null; resolved_at?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; reconciliation_id?: string; company_id?: string; source?: string; line_no?: number | null; line_date?: string | null; date_text?: string | null; line_type?: string; reference?: string | null; description?: string | null; debit?: number | null; credit?: number | null; amount?: number; balance?: number | null; page?: string | null; status?: string; match_method?: string | null; match_confirmed?: boolean; matched_table?: string | null; matched_id?: string | null; matched_ref?: string | null; matched_date?: string | null; matched_amount?: number | null; suggestions?: Json | null; likely_cause?: string | null; resolution?: string | null; resolved_by?: string | null; resolved_at?: string | null; created_at?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "supplier_soa_recon_lines_reconciliation_id_fkey"; columns: ["reconciliation_id"]; isOneToOne: false; referencedRelation: "supplier_soa_reconciliations"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_soa_recon_lines_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] },
        ]
      }
      supplier_soa_reconciliations: {
        Row: { id: string; company_id: string; supplier_id: string; period_start: string; period_end: string; soa_document_id: string | null; status: string; extraction_status: string; extraction_note: string | null; soa_statement_date: string | null; supplier_opening: number | null; supplier_invoices: number | null; supplier_payments: number | null; supplier_credit_notes: number | null; supplier_debit_notes: number | null; supplier_closing: number | null; supplier_stated_opening: number | null; supplier_stated_closing: number | null; our_opening: number | null; our_invoices: number | null; our_payments: number | null; our_credit_notes: number | null; our_debit_notes: number | null; our_closing: number | null; difference: number | null; remarks: string | null; uploaded_by: string | null; uploaded_at: string; reconciled_by: string | null; reconciled_at: string | null; verified_by: string | null; verified_at: string | null; approved_by: string | null; approved_at: string | null; approval_note: string | null; exception_approved_by: string | null; exception_approved_at: string | null; exception_note: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; company_id: string; supplier_id: string; period_start: string; period_end: string; soa_document_id?: string | null; status?: string; extraction_status?: string; extraction_note?: string | null; soa_statement_date?: string | null; supplier_opening?: number | null; supplier_invoices?: number | null; supplier_payments?: number | null; supplier_credit_notes?: number | null; supplier_debit_notes?: number | null; supplier_closing?: number | null; supplier_stated_opening?: number | null; supplier_stated_closing?: number | null; our_opening?: number | null; our_invoices?: number | null; our_payments?: number | null; our_credit_notes?: number | null; our_debit_notes?: number | null; our_closing?: number | null; difference?: number | null; remarks?: string | null; uploaded_by?: string | null; uploaded_at?: string; reconciled_by?: string | null; reconciled_at?: string | null; verified_by?: string | null; verified_at?: string | null; approved_by?: string | null; approved_at?: string | null; approval_note?: string | null; exception_approved_by?: string | null; exception_approved_at?: string | null; exception_note?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; company_id?: string; supplier_id?: string; period_start?: string; period_end?: string; soa_document_id?: string | null; status?: string; extraction_status?: string; extraction_note?: string | null; soa_statement_date?: string | null; supplier_opening?: number | null; supplier_invoices?: number | null; supplier_payments?: number | null; supplier_credit_notes?: number | null; supplier_debit_notes?: number | null; supplier_closing?: number | null; supplier_stated_opening?: number | null; supplier_stated_closing?: number | null; our_opening?: number | null; our_invoices?: number | null; our_payments?: number | null; our_credit_notes?: number | null; our_debit_notes?: number | null; our_closing?: number | null; difference?: number | null; remarks?: string | null; uploaded_by?: string | null; uploaded_at?: string; reconciled_by?: string | null; reconciled_at?: string | null; verified_by?: string | null; verified_at?: string | null; approved_by?: string | null; approved_at?: string | null; approval_note?: string | null; exception_approved_by?: string | null; exception_approved_at?: string | null; exception_note?: string | null; created_at?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "supplier_soa_reconciliations_company_id_fkey"; columns: ["company_id"]; isOneToOne: false; referencedRelation: "companies"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_soa_reconciliations_supplier_id_fkey"; columns: ["supplier_id"]; isOneToOne: false; referencedRelation: "suppliers"; referencedColumns: ["id"] },
          { foreignKeyName: "supplier_soa_reconciliations_soa_document_id_fkey"; columns: ["soa_document_id"]; isOneToOne: false; referencedRelation: "documents"; referencedColumns: ["id"] },
        ]
      }
      suppliers: {
        Row: {
          account_code: string | null
          area: string | null
          billing_address: string | null
          category: string | null
          company_id: string
          contact_person: string | null
          created_at: string
          credit_limit: number | null
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          payment_terms: string | null
          phone: string | null
          registration_no: string | null
          status: string
          updated_at: string
          pic_name: string | null
          pic_whatsapp: string | null
        }
        Insert: {
          account_code?: string | null
          area?: string | null
          billing_address?: string | null
          category?: string | null
          company_id: string
          contact_person?: string | null
          created_at?: string
          credit_limit?: number | null
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          registration_no?: string | null
          status?: string
          updated_at?: string
          pic_name?: string | null
          pic_whatsapp?: string | null
        }
        Update: {
          account_code?: string | null
          area?: string | null
          billing_address?: string | null
          category?: string | null
          company_id?: string
          contact_person?: string | null
          created_at?: string
          credit_limit?: number | null
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          registration_no?: string | null
          status?: string
          updated_at?: string
          pic_name?: string | null
          pic_whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      task_audit_log: {
        Row: {
          action: string
          company_id: string
          created_at: string
          id: string
          new_value: string | null
          performed_by: string | null
          previous_value: string | null
          reason: string | null
          related_id: string
          related_table: string
        }
        Insert: {
          action: string
          company_id: string
          created_at?: string
          id?: string
          new_value?: string | null
          performed_by?: string | null
          previous_value?: string | null
          reason?: string | null
          related_id: string
          related_table: string
        }
        Update: {
          action?: string
          company_id?: string
          created_at?: string
          id?: string
          new_value?: string | null
          performed_by?: string | null
          previous_value?: string | null
          reason?: string | null
          related_id?: string
          related_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_audit_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      task_proofs: {
        Row: {
          company_id: string
          created_at: string
          document_id: string
          id: string
          proof_type: string
          related_id: string
          related_table: string
          remarks: string | null
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          document_id: string
          id?: string
          proof_type?: string
          related_id: string
          related_table: string
          remarks?: string | null
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          document_id?: string
          id?: string
          proof_type?: string
          related_id?: string
          related_table?: string
          remarks?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_proofs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_proofs_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      user_company_access: {
        Row: {
          allowed_modules: string[] | null
          company_id: string | null
          granted_at: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          allowed_modules?: string[] | null
          company_id?: string | null
          granted_at?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          allowed_modules?: string[] | null
          company_id?: string | null
          granted_at?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_company_access_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_company_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_maintenance_records: {
        Row: {
          company_id: string
          cost: number
          created_at: string
          created_by: string | null
          document_id: string | null
          id: string
          next_service_date: string | null
          notes: string | null
          service_date: string
          vehicle_id: string
        }
        Insert: {
          company_id: string
          cost?: number
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          next_service_date?: string | null
          notes?: string | null
          service_date: string
          vehicle_id: string
        }
        Update: {
          company_id?: string
          cost?: number
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          next_service_date?: string | null
          notes?: string | null
          service_date?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_maintenance_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_maintenance_records_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_maintenance_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_maintenance_records_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_mutations: {
        Row: {
          client_created_at: string | null
          device_id: string
          id: string
          op: string
          received_at: string
          result: Json | null
          status: string
          user_id: string
        }
        Insert: {
          client_created_at?: string | null
          device_id: string
          id: string
          op: string
          received_at?: string
          result?: Json | null
          status: string
          user_id?: string
        }
        Update: {
          client_created_at?: string | null
          device_id?: string
          id?: string
          op?: string
          received_at?: string
          result?: Json | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      sync_conflicts: {
        Row: {
          base_version: Json | null
          company_id: string | null
          detected_at: string
          device_id: string
          id: string
          local_version: Json
          mutation_id: string
          op: string
          record_id: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          server_version: Json | null
          table_name: string
          user_id: string
        }
        Insert: {
          base_version?: Json | null
          company_id?: string | null
          detected_at?: string
          device_id: string
          id?: string
          local_version: Json
          mutation_id: string
          op: string
          record_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          server_version?: Json | null
          table_name: string
          user_id?: string
        }
        Update: {
          base_version?: Json | null
          company_id?: string | null
          detected_at?: string
          device_id?: string
          id?: string
          local_version?: Json
          mutation_id?: string
          op?: string
          record_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          server_version?: Json | null
          table_name?: string
          user_id?: string
        }
        Relationships: []
      }
      wastage_log: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          document_id: string | null
          estimated_value: number | null
          id: string
          item: string
          notes: string | null
          quantity: number
          reason: string
          unit: string | null
          updated_at: string
          wasted_on: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          estimated_value?: number | null
          id?: string
          item: string
          notes?: string | null
          quantity: number
          reason: string
          unit?: string | null
          updated_at?: string
          wasted_on?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          estimated_value?: number | null
          id?: string
          item?: string
          notes?: string | null
          quantity?: number
          reason?: string
          unit?: string | null
          updated_at?: string
          wasted_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "wastage_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wastage_log_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wastage_log_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          company_id: string
          created_at: string
          id: string
          insurance_expiry: string | null
          next_maintenance_due: string | null
          plate_number: string
          road_tax_expiry: string | null
          status: string
          updated_at: string
          vehicle_type: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          insurance_expiry?: string | null
          next_maintenance_due?: string | null
          plate_number: string
          road_tax_expiry?: string | null
          status?: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          insurance_expiry?: string | null
          next_maintenance_due?: string | null
          plate_number?: string
          road_tax_expiry?: string | null
          status?: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_ai_invoice_job: { Args: { p_job_id?: string | null }; Returns: AiInvoiceJobRow[] }
      current_user_is_super_admin: { Args: never; Returns: boolean }
      user_can_use_operation_petty_cash: { Args: never; Returns: boolean }
      user_can_use_payroll_centre: { Args: never; Returns: boolean }
      user_gets_payment_reminders: { Args: never; Returns: boolean }
      user_is_leave_editor: { Args: never; Returns: boolean }
      user_is_staff_leave_ot_viewer: { Args: never; Returns: boolean }
      user_can_approve_leave: { Args: never; Returns: boolean }
      user_can_view_staff_leave: { Args: never; Returns: boolean }
      user_is_local_staff: { Args: never; Returns: boolean }
      user_has_quotation_request_access: { Args: never; Returns: boolean }
      user_can_manage_event_pnl: { Args: { target_company_id: string }; Returns: boolean }
      find_autocount_customer_invoice: {
        Args: { p_number: string }
        Returns: { customer_invoice_id: string; invoice_number: string; company_name: string; customer_name: string | null; catering_event_id: string | null; event_name: string | null; event_reference: string | null; event_date: string | null }[]
      }
      event_autocount_costs: {
        Args: { p_event_ids: string[] }
        Returns: { catering_event_id: string; source: string; source_id: string; reference: string | null; cost_date: string; amount: number; autocount_invoice_no: string; party_name: string | null; company_name: string; category_text: string | null; items: { item_name: string; line_total: number }[] }[]
      }
      event_autocount_supplier_invoices: {
        Args: { p_event_ids: string[] }
        Returns: { catering_event_id: string; supplier_invoice_id: string; invoice_number: string; invoice_date: string; amount: number; autocount_invoice_no: string; supplier_name: string | null; company_name: string; items: { item_name: string; line_total: number }[] }[]
      }
      quotation_request_people: { Args: never; Returns: { user_id: string; full_name: string | null }[] }
      user_has_company_access: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      user_has_module: {
        Args: { module_key: string; target_company_id: string }
        Returns: boolean
      }
      user_can_approve_supplier_payments: { Args: never; Returns: boolean }
      user_can_manage_payments: {
        Args: { target_category: string; target_company_id: string }
        Returns: boolean
      }
      user_is_module_editor: {
        Args: { target_company_id: string; target_module: string }
        Returns: boolean
      }
      user_is_company_admin: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      user_is_ot_manager: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      user_can_approve_ot: {
        Args: { target_company_id: string }
        Returns: boolean
      }
      user_owns_employee: {
        Args: { target_employee_id: string }
        Returns: boolean
      }
    }
    Enums: {
      event_status:
        | "enquiry"
        | "quoted"
        | "date_confirmed"
        | "details_pending"
        | "ready_for_planning"
        | "confirmed"
        | "in_production"
        | "delivered"
        | "completed"
        | "cancelled"
      invoice_status:
        | "draft"
        | "pending_review"
        | "approved"
        | "paid"
        | "overdue"
        | "disputed"
        | "issued"
        | "partially_paid"
      user_role: "super_admin" | "company_admin" | "dept_manager" | "staff"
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
      event_status: [
        "enquiry",
        "quoted",
        "date_confirmed",
        "details_pending",
        "ready_for_planning",
        "confirmed",
        "in_production",
        "delivered",
        "completed",
        "cancelled",
      ],
      invoice_status: [
        "draft",
        "pending_review",
        "approved",
        "paid",
        "overdue",
        "disputed",
        "issued",
        "partially_paid",
      ],
      user_role: ["super_admin", "company_admin", "dept_manager", "staff"],
    },
  },
} as const

/** AI Smart Invoice Reader: one uploaded supplier invoice file and its (unapproved) reading. */
export type AiInvoiceJobRow = {
  id: string
  company_id: string
  document_id: string
  original_filename: string
  file_sha256: string | null
  file_size: number | null
  detected_format: string | null
  detected_mime: string | null
  status: "queued" | "processing" | "extracted" | "needs_review" | "duplicate" | "failed" | "approved" | "rejected"
  attempts: number
  max_attempts: number
  next_attempt_at: string
  locked_at: string | null
  locked_by: string | null
  error_code: string | null
  error_message: string | null
  error_recovery: string | null
  provider: string | null
  model: string | null
  original: Json | null
  edited: Json | null
  report: Json | null
  checks: Json | null
  needs_review: boolean
  matched_supplier_id: string | null
  purchase_order_id: string | null
  supplier_name: string | null
  invoice_number: string | null
  invoice_date: string | null
  total_amount: number | null
  po_number: string | null
  event_reference: string | null
  supplier_invoice_id: string | null
  duplicate_override: boolean
  reviewed_by: string | null
  approved_by: string | null
  approved_at: string | null
  rejected_by: string | null
  rejected_at: string | null
  reject_reason: string | null
  client_upload_id: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type AiInvoiceEventRow = {
  id: string
  job_id: string
  company_id: string
  action: string
  actor: string | null
  details: Json | null
  created_at: string
}
