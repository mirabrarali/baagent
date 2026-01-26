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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      artifacts: {
        Row: {
          content: Json
          created_at: string
          deleted_at: string | null
          description: string | null
          display_order: number
          id: string
          parent_id: string | null
          project_id: string
          title: string
          type: Database["public"]["Enums"]["artifact_type"]
          updated_at: string
          version: number
        }
        Insert: {
          content?: Json
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          id?: string
          parent_id?: string | null
          project_id: string
          title: string
          type: Database["public"]["Enums"]["artifact_type"]
          updated_at?: string
          version?: number
        }
        Update: {
          content?: Json
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          display_order?: number
          id?: string
          parent_id?: string | null
          project_id?: string
          title?: string
          type?: Database["public"]["Enums"]["artifact_type"]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "artifacts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "artifacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artifacts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          breakdown: Json
          created_at: string
          id: string
          notes: string | null
          project_id: string
          role_rates: Json
          total_cost: number
          total_hours: number
          updated_at: string
        }
        Insert: {
          breakdown?: Json
          created_at?: string
          id?: string
          notes?: string | null
          project_id: string
          role_rates?: Json
          total_cost?: number
          total_hours?: number
          updated_at?: string
        }
        Update: {
          breakdown?: Json
          created_at?: string
          id?: string
          notes?: string | null
          project_id?: string
          role_rates?: Json
          total_cost?: number
          total_hours?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          project_id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          project_id: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          project_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          deleted_at: string | null
          extracted_text: string | null
          file_name: string
          file_size: number
          file_type: string
          id: string
          project_id: string
          storage_path: string
          user_id: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          extracted_text?: string | null
          file_name: string
          file_size: number
          file_type: string
          id?: string
          project_id: string
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          extracted_text?: string | null
          file_name?: string
          file_size?: number
          file_type?: string
          id?: string
          project_id?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      estimates: {
        Row: {
          artifact_id: string | null
          created_at: string
          deleted_at: string | null
          effort_hours: number
          feature_name: string
          hourly_rate: number
          id: string
          notes: string | null
          project_id: string
          updated_at: string
        }
        Insert: {
          artifact_id?: string | null
          created_at?: string
          deleted_at?: string | null
          effort_hours?: number
          feature_name: string
          hourly_rate?: number
          id?: string
          notes?: string | null
          project_id: string
          updated_at?: string
        }
        Update: {
          artifact_id?: string | null
          created_at?: string
          deleted_at?: string | null
          effort_hours?: number
          feature_name?: string
          hourly_rate?: number
          id?: string
          notes?: string | null
          project_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estimates_artifact_id_fkey"
            columns: ["artifact_id"]
            isOneToOne: false
            referencedRelation: "artifacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estimates_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_chunks: {
        Row: {
          chunk_index: number
          chunk_text: string
          created_at: string
          document_id: string
          embedding: string | null
          id: string
          metadata: Json | null
          project_id: string
        }
        Insert: {
          chunk_index?: number
          chunk_text: string
          created_at?: string
          document_id: string
          embedding?: string | null
          id?: string
          metadata?: Json | null
          project_id: string
        }
        Update: {
          chunk_index?: number
          chunk_text?: string
          created_at?: string
          document_id?: string
          embedding?: string | null
          id?: string
          metadata?: Json | null
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_chunks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      prd_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          is_resolved: boolean
          parent_id: string | null
          prd_id: string
          section_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          parent_id?: string | null
          prd_id: string
          section_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          parent_id?: string | null
          prd_id?: string
          section_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prd_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "prd_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prd_comments_prd_id_fkey"
            columns: ["prd_id"]
            isOneToOne: false
            referencedRelation: "prds"
            referencedColumns: ["id"]
          },
        ]
      }
      prds: {
        Row: {
          content: Json
          created_at: string
          deleted_at: string | null
          id: string
          is_current: boolean
          project_id: string
          updated_at: string
          version: number
        }
        Insert: {
          content?: Json
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_current?: boolean
          project_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          content?: Json
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_current?: boolean
          project_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "prds_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          role: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          role?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_answers: {
        Row: {
          ai_generated_answer: string | null
          answer: string | null
          citations: Json | null
          confidence: Database["public"]["Enums"]["confidence_level"] | null
          created_at: string
          id: string
          is_edited: boolean
          project_id: string
          question_id: string
          updated_at: string
        }
        Insert: {
          ai_generated_answer?: string | null
          answer?: string | null
          citations?: Json | null
          confidence?: Database["public"]["Enums"]["confidence_level"] | null
          created_at?: string
          id?: string
          is_edited?: boolean
          project_id: string
          question_id: string
          updated_at?: string
        }
        Update: {
          ai_generated_answer?: string | null
          answer?: string | null
          citations?: Json | null
          confidence?: Database["public"]["Enums"]["confidence_level"] | null
          created_at?: string
          id?: string
          is_edited?: boolean
          project_id?: string
          question_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_answers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          constraints: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          domain: string | null
          id: string
          name: string
          problem_statement: string | null
          status: Database["public"]["Enums"]["project_status"]
          target_users: string | null
          timeline_goal: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          constraints?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          domain?: string | null
          id?: string
          name: string
          problem_statement?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_users?: string | null
          timeline_goal?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          constraints?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          domain?: string | null
          id?: string
          name?: string
          problem_statement?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_users?: string | null
          timeline_goal?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      question_categories: {
        Row: {
          description: string | null
          display_order: number
          id: string
          name: string
        }
        Insert: {
          description?: string | null
          display_order?: number
          id?: string
          name: string
        }
        Update: {
          description?: string | null
          display_order?: number
          id?: string
          name?: string
        }
        Relationships: []
      }
      questions: {
        Row: {
          category_id: string
          description: string | null
          display_order: number
          id: string
          is_required: boolean
          question_text: string
        }
        Insert: {
          category_id: string
          description?: string | null
          display_order?: number
          id?: string
          is_required?: boolean
          question_text: string
        }
        Update: {
          category_id?: string
          description?: string | null
          display_order?: number
          id?: string
          is_required?: boolean
          question_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "question_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_rates: {
        Row: {
          created_at: string
          hourly_rate: number
          id: string
          project_id: string
          resource_type: string
        }
        Insert: {
          created_at?: string
          hourly_rate?: number
          id?: string
          project_id: string
          resource_type: string
        }
        Update: {
          created_at?: string
          hourly_rate?: number
          id?: string
          project_id?: string
          resource_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_rates_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
      artifact_type: "epic" | "user_story" | "test_case" | "acceptance_criteria"
      confidence_level: "high" | "medium" | "low"
      project_status: "draft" | "in_progress" | "completed" | "paused"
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
    Enums: {
      app_role: ["admin", "user"],
      artifact_type: ["epic", "user_story", "test_case", "acceptance_criteria"],
      confidence_level: ["high", "medium", "low"],
      project_status: ["draft", "in_progress", "completed", "paused"],
    },
  },
} as const
