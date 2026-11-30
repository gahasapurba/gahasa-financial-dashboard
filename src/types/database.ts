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
      app_owners: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assets: {
        Row: {
          account_name: string | null
          balance: number
          category: string
          id: string
          last_updated: string | null
          name: string
          notes: string | null
        }
        Insert: {
          account_name?: string | null
          balance?: number
          category: string
          id?: string
          last_updated?: string | null
          name: string
          notes?: string | null
        }
        Update: {
          account_name?: string | null
          balance?: number
          category?: string
          id?: string
          last_updated?: string | null
          name?: string
          notes?: string | null
        }
        Relationships: []
      }
      budgeting: {
        Row: {
          bonus_allowance: number | null
          created_at: string | null
          daily_needs_budget: number | null
          emergency_savings: number | null
          family_savings: number | null
          general_savings: number | null
          housing_budget: number | null
          id: string
          investments: number | null
          marriage_savings: number | null
          month: number
          month_name: string
          monthly_salary: number | null
          notes: string | null
          shopping_budget: number | null
          social_savings: number | null
          subscriptions_budget: number | null
          total_income: number | null
          updated_at: string | null
          year: number
        }
        Insert: {
          bonus_allowance?: number | null
          created_at?: string | null
          daily_needs_budget?: number | null
          emergency_savings?: number | null
          family_savings?: number | null
          general_savings?: number | null
          housing_budget?: number | null
          id?: string
          investments?: number | null
          marriage_savings?: number | null
          month: number
          month_name: string
          monthly_salary?: number | null
          notes?: string | null
          shopping_budget?: number | null
          social_savings?: number | null
          subscriptions_budget?: number | null
          total_income?: number | null
          updated_at?: string | null
          year: number
        }
        Update: {
          bonus_allowance?: number | null
          created_at?: string | null
          daily_needs_budget?: number | null
          emergency_savings?: number | null
          family_savings?: number | null
          general_savings?: number | null
          housing_budget?: number | null
          id?: string
          investments?: number | null
          marriage_savings?: number | null
          month?: number
          month_name?: string
          monthly_salary?: number | null
          notes?: string | null
          shopping_budget?: number | null
          social_savings?: number | null
          subscriptions_budget?: number | null
          total_income?: number | null
          updated_at?: string | null
          year?: number
        }
        Relationships: []
      }
      categories: {
        Row: {
          color: string | null
          created_at: string | null
          icon: string | null
          id: string
          name: string
          percentage: number | null
          type: string
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          icon?: string | null
          id?: string
          name: string
          percentage?: number | null
          type: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          icon?: string | null
          id?: string
          name?: string
          percentage?: number | null
          type?: string
        }
        Relationships: []
      }
      recurring_transactions: {
        Row: {
          account: string
          amount: number
          category: string
          created_at: string
          day_of_month: number
          description: string
          end_month: string | null
          id: string
          is_active: boolean
          last_generated_month: string | null
          notes: string | null
          start_month: string
          updated_at: string
        }
        Insert: {
          account?: string
          amount: number
          category: string
          created_at?: string
          day_of_month: number
          description: string
          end_month?: string | null
          id?: string
          is_active?: boolean
          last_generated_month?: string | null
          notes?: string | null
          start_month: string
          updated_at?: string
        }
        Update: {
          account?: string
          amount?: number
          category?: string
          created_at?: string
          day_of_month?: number
          description?: string
          end_month?: string | null
          id?: string
          is_active?: boolean
          last_generated_month?: string | null
          notes?: string | null
          start_month?: string
          updated_at?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: Json
        }
        Relationships: []
      }
      transactions: {
        Row: {
          account: string | null
          amount: number
          category: string
          created_at: string | null
          date: string
          description: string
          id: string
          is_completed: boolean | null
          month: number | null
          notes: string | null
          recurring_id: string | null
          recurring_period: string | null
          updated_at: string | null
          year: number | null
        }
        Insert: {
          account?: string | null
          amount: number
          category: string
          created_at?: string | null
          date: string
          description: string
          id?: string
          is_completed?: boolean | null
          month?: number | null
          notes?: string | null
          recurring_id?: string | null
          recurring_period?: string | null
          updated_at?: string | null
          year?: number | null
        }
        Update: {
          account?: string | null
          amount?: number
          category?: string
          created_at?: string | null
          date?: string
          description?: string
          id?: string
          is_completed?: boolean | null
          month?: number | null
          notes?: string | null
          recurring_id?: string | null
          recurring_period?: string | null
          updated_at?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_recurring_transactions: {
        Args: { p_today: string }
        Returns: number
      }
      is_app_owner: { Args: never; Returns: boolean }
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
