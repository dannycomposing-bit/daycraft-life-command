export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Database row types (Phase 6.2 — sync in Phase 6.3). */
export interface ProfileRow {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface LifeDocumentRow {
  user_id: string;
  document: Json;
  revision: number;
  schema_version: number;
  updated_at: string;
  updated_by_device: string | null;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          user_id: string;
          display_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string | null;
          avatar_url?: string | null;
          updated_at?: string;
        };
      };
      life_documents: {
        Row: LifeDocumentRow;
        Insert: {
          user_id: string;
          document?: Json;
          revision?: number;
          schema_version?: number;
          updated_at?: string;
          updated_by_device?: string | null;
        };
        Update: {
          document?: Json;
          revision?: number;
          schema_version?: number;
          updated_at?: string;
          updated_by_device?: string | null;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}