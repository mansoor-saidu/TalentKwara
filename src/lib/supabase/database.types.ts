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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      applications: {
        Row: {
          job_id: string
          notes: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          job_id: string
          notes?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          job_id?: string
          notes?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          flow: string
          id: string
          job_id: string | null
          messages: NonNullable<Json>
          state: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          flow: string
          id?: string
          job_id?: string | null
          messages?: NonNullable<Json>
          state?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          flow?: string
          id?: string
          job_id?: string | null
          messages?: NonNullable<Json>
          state?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_exports: {
        Row: {
          created_at: string
          id: string
          job_id: string | null
          label: string
          profile: NonNullable<Json>
          storage_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id?: string | null
          label: string
          profile: NonNullable<Json>
          storage_path?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string | null
          label?: string
          profile?: NonNullable<Json>
          storage_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_exports_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      experiences: {
        Row: {
          bullets: string[]
          created_at: string
          dates: string
          entry_id: string
          organization: string
          position: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bullets?: string[]
          created_at?: string
          dates?: string
          entry_id?: string
          organization?: string
          position?: number
          title?: string
          user_id?: string
        }
        Update: {
          bullets?: string[]
          created_at?: string
          dates?: string
          entry_id?: string
          organization?: string
          position?: number
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          application_destination: string | null
          application_type: string
          category: string
          company: string
          created_at: string
          deadline: string | null
          description: string
          eligible_countries: string[]
          evidence: NonNullable<Json>
          experience_level: string
          id: string
          instructions: string
          is_demo: boolean
          last_checked: string | null
          lead_id: string | null
          location: string
          owner_id: string | null
          posted_at: string
          preferred_skills: string[]
          required_documents: string[]
          required_skills: string[]
          responsibilities: string[]
          review_status: string
          salary: string
          source_label: string
          source_url: string | null
          status: string
          subject_line: string | null
          task_keywords: string[]
          title: string
          work_mode: string
        }
        ComputedFields: never
        Insert: {
          application_destination?: string | null
          application_type?: string
          category?: string
          company: string
          created_at?: string
          deadline?: string | null
          description?: string
          eligible_countries?: string[]
          evidence?: NonNullable<Json>
          experience_level?: string
          id: string
          instructions?: string
          is_demo?: boolean
          last_checked?: string | null
          lead_id?: string | null
          location?: string
          owner_id?: string | null
          posted_at?: string
          preferred_skills?: string[]
          required_documents?: string[]
          required_skills?: string[]
          responsibilities?: string[]
          review_status?: string
          salary?: string
          source_label?: string
          source_url?: string | null
          status?: string
          subject_line?: string | null
          task_keywords?: string[]
          title: string
          work_mode?: string
        }
        Update: {
          application_destination?: string | null
          application_type?: string
          category?: string
          company?: string
          created_at?: string
          deadline?: string | null
          description?: string
          eligible_countries?: string[]
          evidence?: NonNullable<Json>
          experience_level?: string
          id?: string
          instructions?: string
          is_demo?: boolean
          last_checked?: string | null
          lead_id?: string | null
          location?: string
          owner_id?: string | null
          posted_at?: string
          preferred_skills?: string[]
          required_documents?: string[]
          required_skills?: string[]
          responsibilities?: string[]
          review_status?: string
          salary?: string
          source_label?: string
          source_url?: string | null
          status?: string
          subject_line?: string | null
          task_keywords?: string[]
          title?: string
          work_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          application_destination: string | null
          application_type: string
          company: string
          created_at: string
          deadline: string | null
          description: string
          eligible_countries: string[]
          evidence: NonNullable<Json>
          id: string
          instructions: string
          is_demo: boolean
          location: string
          media_path: string | null
          preferred_skills: string[]
          questions: string[]
          raw_text: string
          required_documents: string[]
          required_skills: string[]
          salary: string
          source_label: string
          source_url: string | null
          status: string
          subject_line: string | null
          title: string
          user_id: string
          warnings: string[]
          work_mode: string
        }
        ComputedFields: never
        Insert: {
          application_destination?: string | null
          application_type?: string
          company?: string
          created_at?: string
          deadline?: string | null
          description?: string
          eligible_countries?: string[]
          evidence?: NonNullable<Json>
          id?: string
          instructions?: string
          is_demo?: boolean
          location?: string
          media_path?: string | null
          preferred_skills?: string[]
          questions?: string[]
          raw_text?: string
          required_documents?: string[]
          required_skills?: string[]
          salary?: string
          source_label?: string
          source_url?: string | null
          status?: string
          subject_line?: string | null
          title?: string
          user_id?: string
          warnings?: string[]
          work_mode?: string
        }
        Update: {
          application_destination?: string | null
          application_type?: string
          company?: string
          created_at?: string
          deadline?: string | null
          description?: string
          eligible_countries?: string[]
          evidence?: NonNullable<Json>
          id?: string
          instructions?: string
          is_demo?: boolean
          location?: string
          media_path?: string | null
          preferred_skills?: string[]
          questions?: string[]
          raw_text?: string
          required_documents?: string[]
          required_skills?: string[]
          salary?: string
          source_label?: string
          source_url?: string | null
          status?: string
          subject_line?: string | null
          title?: string
          user_id?: string
          warnings?: string[]
          work_mode?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          city: string
          confirmed: boolean
          country: string
          created_at: string
          education: string
          email: string
          headline: string
          is_demo: boolean
          name: string
          nysc: string
          phone: string
          projects: string
          skills: string[]
          state: string
          summary: string
          target_roles: string[]
          updated_at: string
          user_id: string
          willing_to_relocate: boolean
          work_modes: string[]
        }
        ComputedFields: never
        Insert: {
          city?: string
          confirmed?: boolean
          country?: string
          created_at?: string
          education?: string
          email?: string
          headline?: string
          is_demo?: boolean
          name?: string
          nysc?: string
          phone?: string
          projects?: string
          skills?: string[]
          state?: string
          summary?: string
          target_roles?: string[]
          updated_at?: string
          user_id: string
          willing_to_relocate?: boolean
          work_modes?: string[]
        }
        Update: {
          city?: string
          confirmed?: boolean
          country?: string
          created_at?: string
          education?: string
          email?: string
          headline?: string
          is_demo?: boolean
          name?: string
          nysc?: string
          phone?: string
          projects?: string
          skills?: string[]
          state?: string
          summary?: string
          target_roles?: string[]
          updated_at?: string
          user_id?: string
          willing_to_relocate?: boolean
          work_modes?: string[]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_rate_limit:
        | { Args: { bucket: string; max_per_minute: number }; Returns: boolean }
        | {
            Args: { bucket: string; caller_id: string; max_per_minute: number }
            Returns: boolean
          }
      publish_lead: {
        Args: { lead_id: string; opportunity: Json }
        Returns: {
          application_destination: string | null
          application_type: string
          category: string
          company: string
          created_at: string
          deadline: string | null
          description: string
          eligible_countries: string[]
          evidence: NonNullable<Json>
          experience_level: string
          id: string
          instructions: string
          is_demo: boolean
          last_checked: string | null
          lead_id: string | null
          location: string
          owner_id: string | null
          posted_at: string
          preferred_skills: string[]
          required_documents: string[]
          required_skills: string[]
          responsibilities: string[]
          review_status: string
          salary: string
          source_label: string
          source_url: string | null
          status: string
          subject_line: string | null
          task_keywords: string[]
          title: string
          work_mode: string
        }[]
        SetofOptions: {
          from: "*"
          to: "jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reset_workspace: { Args: Record<PropertyKey, never>; Returns: undefined }
      save_profile: { Args: { p: Json }; Returns: undefined }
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
