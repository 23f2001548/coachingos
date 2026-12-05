/**
 * HAND-WRITTEN to mirror supabase/migrations/2026120500{0100..0600}.
 * Replace with generated types (`npm run db:types`) as soon as a Supabase database is available;
 * the generated file has the same shape, so imports keep working.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string; updated_at: string };

type UserRole = 'platform_owner' | 'owner' | 'admin' | 'accountant' | 'teacher' | 'student' | 'guardian';
type InstituteStatus = 'active' | 'suspended';

export type Database = {
  __InternalSupabase: { PostgrestVersion: '13' };
  public: {
    Tables: {
      plans: {
        Row: {
          id: string;
          name: string;
          student_limit: number | null;
          staff_limit: number | null;
          messaging_quota: number | null;
          features: Json;
        } & Timestamps;
        Insert: {
          id?: string;
          name: string;
          student_limit?: number | null;
          staff_limit?: number | null;
          messaging_quota?: number | null;
          features?: Json;
        } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['plans']['Insert']>;
        Relationships: [];
      };
      institutes: {
        Row: {
          id: string;
          slug: string;
          name: string;
          status: InstituteStatus;
          plan_id: string | null;
          logo_key: string | null;
          timezone: string;
          currency: string;
        } & Timestamps;
        Insert: {
          id?: string;
          slug: string;
          name: string;
          status?: InstituteStatus;
          plan_id?: string | null;
          logo_key?: string | null;
          timezone?: string;
          currency?: string;
        } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['institutes']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'institutes_plan_id_fkey';
            columns: ['plan_id'];
            isOneToOne: false;
            referencedRelation: 'plans';
            referencedColumns: ['id'];
          },
        ];
      };
      institute_settings: {
        Row: {
          institute_id: string;
          attendance_edit_window_days: number;
          low_attendance_threshold: number;
        } & Timestamps;
        Insert: {
          institute_id: string;
          attendance_edit_window_days?: number;
          low_attendance_threshold?: number;
        } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['institute_settings']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'institute_settings_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: true;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          institute_id: string | null;
          role: UserRole;
          full_name: string;
          email: string | null;
          phone: string | null;
          is_active: boolean;
        } & Timestamps;
        Insert: {
          id: string;
          institute_id?: string | null;
          role: UserRole;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          is_active?: boolean;
        } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'profiles_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
        ];
      };
      institute_counters: {
        Row: { institute_id: string; kind: string; next_value: number } & Timestamps;
        Insert: { institute_id: string; kind: string; next_value?: number } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['institute_counters']['Insert']>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: number;
          institute_id: string | null;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          before: Json | null;
          after: Json | null;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          institute_id?: string | null;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          before?: Json | null;
          after?: Json | null;
          reason?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      auth_rate_limits: {
        Row: { key: string; window_start: string; hits: number };
        Insert: { key: string; window_start?: string; hits?: number };
        Update: { key?: string; window_start?: string; hits?: number };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      consume_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
      get_public_tenant: {
        Args: { p_slug: string };
        Returns: {
          id: string;
          slug: string;
          name: string;
          logo_key: string | null;
          status: InstituteStatus;
        }[];
      };
      change_member_role: {
        Args: { p_profile_id: string; p_new_role: UserRole; p_reason: string };
        Returns: undefined;
      };
      set_member_active: {
        Args: { p_profile_id: string; p_active: boolean; p_reason: string };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
  app: {
    Tables: { [_ in never]: never };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: {
      user_role: UserRole;
      institute_status: InstituteStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
