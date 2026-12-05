/**
 * HAND-WRITTEN to mirror supabase/migrations/2026120500{0100..0600} and 2026120600{0700..0900}.
 * Replace with generated types (`npm run db:types`) as soon as a Supabase database is available;
 * the generated file has the same shape, so imports keep working.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string; updated_at: string };

type UserRole = 'platform_owner' | 'owner' | 'admin' | 'accountant' | 'teacher' | 'student' | 'guardian';
type InstituteStatus = 'active' | 'suspended';
type StudentStatus = 'active' | 'inactive' | 'alumni';
type Gender = 'female' | 'male' | 'other';
type GuardianRelation = 'mother' | 'father' | 'guardian' | 'other';
type EnrollmentEndReason = 'transfer' | 'left' | 'completed';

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
      students: {
        Row: { id: string; institute_id: string; roll_number: string; full_name: string; date_of_birth: string | null; gender: Gender | null; phone: string | null; address: string | null; admission_date: string; status: StudentStatus; profile_id: string | null; } & Timestamps;
        Insert: { id?: string; institute_id: string; roll_number: string; full_name: string; date_of_birth?: string | null; gender?: Gender | null; phone?: string | null; address?: string | null; admission_date: string; status?: StudentStatus; profile_id?: string | null; } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['students']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'students_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'students_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      guardians: {
        Row: { id: string; institute_id: string; full_name: string; phone: string; email: string | null; profile_id: string | null; } & Timestamps;
        Insert: { id?: string; institute_id: string; full_name: string; phone: string; email?: string | null; profile_id?: string | null; } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['guardians']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'guardians_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'guardians_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      student_guardians: {
        Row: { student_id: string; guardian_id: string; institute_id: string; relation: GuardianRelation; is_primary: boolean; } & Timestamps;
        Insert: { student_id: string; guardian_id: string; institute_id: string; relation: GuardianRelation; is_primary?: boolean; } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['student_guardians']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'student_guardians_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'students';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'student_guardians_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'guardians';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'student_guardians_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
        ];
      };
      batches: {
        Row: { id: string; institute_id: string; name: string; subjects: string[]; schedule: Json; capacity: number | null; fee_plan_id: string | null; } & Timestamps;
        Insert: { id?: string; institute_id: string; name: string; subjects?: string[]; schedule?: Json; capacity?: number | null; fee_plan_id?: string | null; } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['batches']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'batches_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
        ];
      };
      batch_teachers: {
        Row: { batch_id: string; profile_id: string; institute_id: string; } & Timestamps;
        Insert: { batch_id: string; profile_id: string; institute_id: string; } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['batch_teachers']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'batch_teachers_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'batch_teachers_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'batch_teachers_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
        ];
      };
      enrollments: {
        Row: { id: string; institute_id: string; student_id: string; batch_id: string; started_on: string; ended_on: string | null; end_reason: EnrollmentEndReason | null; } & Timestamps;
        Insert: { id?: string; institute_id: string; student_id: string; batch_id: string; started_on: string; ended_on?: string | null; end_reason?: EnrollmentEndReason | null; } & Partial<Timestamps>;
        Update: Partial<Database['public']['Tables']['enrollments']['Insert']>;
        Relationships: [
          {
            foreignKeyName: 'enrollments_institute_id_fkey';
            columns: ['institute_id'];
            isOneToOne: false;
            referencedRelation: 'institutes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'students';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_batch_id_fkey';
            columns: ['batch_id'];
            isOneToOne: false;
            referencedRelation: 'batches';
            referencedColumns: ['id'];
          },
        ];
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
      create_student: {
        Args: {
          p_full_name: string;
          p_date_of_birth: string | null;
          p_gender: Gender | null;
          p_phone: string | null;
          p_address: string | null;
          p_admission_date: string;
          p_guardians: Json;
          p_batch_id?: string | null;
        };
        Returns: { id: string; roll_number: string }[];
      };
      update_student: {
        Args: {
          p_id: string;
          p_full_name: string;
          p_date_of_birth: string | null;
          p_gender: Gender | null;
          p_phone: string | null;
          p_address: string | null;
          p_admission_date: string;
        };
        Returns: undefined;
      };
      set_student_status: {
        Args: { p_id: string; p_status: StudentStatus; p_reason: string };
        Returns: undefined;
      };
      link_guardian: {
        Args: {
          p_student: string;
          p_full_name: string;
          p_phone: string;
          p_email: string | null;
          p_relation: GuardianRelation;
          p_is_primary: boolean;
        };
        Returns: string;
      };
      unlink_guardian: {
        Args: { p_student: string; p_guardian: string };
        Returns: undefined;
      };
      save_batch: {
        Args: {
          p_id: string | null;
          p_name: string;
          p_subjects: string[];
          p_schedule: Json;
          p_capacity: number | null;
          p_teacher_ids: string[];
        };
        Returns: string;
      };
      enroll_student: {
        Args: { p_student: string; p_batch: string; p_started_on: string };
        Returns: string;
      };
      transfer_student: {
        Args: { p_student: string; p_from_batch: string; p_to_batch: string; p_on: string };
        Returns: string;
      };
      end_enrollment: {
        Args: { p_student: string; p_batch: string; p_on: string; p_reason: EnrollmentEndReason };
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
      student_status: StudentStatus;
      gender: Gender;
      guardian_relation: GuardianRelation;
      enrollment_end_reason: EnrollmentEndReason;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
