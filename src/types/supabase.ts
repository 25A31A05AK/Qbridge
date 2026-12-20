export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          bio: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      enrollments: {
        Row: {
          id: string;
          user_id: string;
          course_id: string;
          status: 'active' | 'completed' | 'paused';
          enrolled_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          course_id: string;
          status?: 'active' | 'completed' | 'paused';
          enrolled_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          course_id?: string;
          status?: 'active' | 'completed' | 'paused';
          enrolled_at?: string;
        };
        Relationships: [];
      };
      lesson_progress: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          completed: boolean;
          completed_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          completed?: boolean;
          completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          lesson_id?: string;
          completed?: boolean;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      simulation_runs: {
        Row: {
          id: string;
          user_id: string;
          scenario_id: string;
          configuration: Json;
          result: Json;
          status: 'completed' | 'diagnosed' | 'failed';
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          scenario_id: string;
          configuration?: Json;
          result?: Json;
          status?: 'completed' | 'diagnosed' | 'failed';
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          scenario_id?: string;
          configuration?: Json;
          result?: Json;
          status?: 'completed' | 'diagnosed' | 'failed';
          created_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          slug: string;
          description: string;
          stack: Json;
          visibility: 'private' | 'unlisted' | 'public';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          slug: string;
          description?: string;
          stack?: Json;
          visibility?: 'private' | 'unlisted' | 'public';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          slug?: string;
          description?: string;
          stack?: Json;
          visibility?: 'private' | 'unlisted' | 'public';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      achievements: {
        Row: {
          id: string;
          user_id: string;
          achievement_key: string;
          earned_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          achievement_key: string;
          earned_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          achievement_key?: string;
          earned_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: 'info' | 'success' | 'warning' | 'diagnosis';
          title: string;
          message: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type?: 'info' | 'success' | 'warning' | 'diagnosis';
          title: string;
          message: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: 'info' | 'success' | 'warning' | 'diagnosis';
          title?: string;
          message?: string;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
