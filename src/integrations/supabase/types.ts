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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          organization_id: string
          resource_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          organization_id: string
          resource_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          organization_id?: string
          resource_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          assigned_role: string
          created_at: string
          expires_at: string
          id: string
          invited_email: string
          organization_id: string
          revoked_at: string | null
          token_hash: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          assigned_role: string
          created_at?: string
          expires_at?: string
          id?: string
          invited_email: string
          organization_id: string
          revoked_at?: string | null
          token_hash: string
          workspace_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          assigned_role?: string
          created_at?: string
          expires_at?: string
          id?: string
          invited_email?: string
          organization_id?: string
          revoked_at?: string | null
          token_hash?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_organization_id_workspace_id_fkey"
            columns: ["organization_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      media_assets: {
        Row: {
          asset_type: string
          created_at: string
          file_size: number
          filename: string
          id: string
          mime_type: string
          organization_id: string
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          created_at?: string
          file_size: number
          filename: string
          id?: string
          mime_type: string
          organization_id: string
          storage_path: string
          uploaded_by: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          file_size?: number
          filename?: string
          id?: string
          mime_type?: string
          organization_id?: string
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          branding: NonNullable<Json>
          created_at: string
          id: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branding?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          branding?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      presentation_chapters: {
        Row: {
          background_asset_id: string | null
          blocks: NonNullable<Json>
          branding: NonNullable<Json>
          created_at: string
          hidden: boolean
          id: string
          layout: string
          narration: NonNullable<Json>
          organization_id: string
          position: number
          presentation_id: string
          signoff: NonNullable<Json>
          subtitle: string
          summary: string
          thumbnail_asset_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_asset_id?: string | null
          blocks?: NonNullable<Json>
          branding?: NonNullable<Json>
          created_at?: string
          hidden?: boolean
          id: string
          layout?: string
          narration?: NonNullable<Json>
          organization_id: string
          position: number
          presentation_id: string
          signoff?: NonNullable<Json>
          subtitle?: string
          summary?: string
          thumbnail_asset_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          background_asset_id?: string | null
          blocks?: NonNullable<Json>
          branding?: NonNullable<Json>
          created_at?: string
          hidden?: boolean
          id?: string
          layout?: string
          narration?: NonNullable<Json>
          organization_id?: string
          position?: number
          presentation_id?: string
          signoff?: NonNullable<Json>
          subtitle?: string
          summary?: string
          thumbnail_asset_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentation_chapters_background_asset_id_fkey"
            columns: ["background_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presentation_chapters_organization_id_presentation_id_fkey"
            columns: ["organization_id", "presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "presentation_chapters_thumbnail_asset_id_fkey"
            columns: ["thumbnail_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      presentation_media_references: {
        Row: {
          asset_id: string
          revision_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          revision_id: string
        }
        Update: {
          asset_id?: string
          revision_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentation_media_references_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presentation_media_references_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "presentation_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      presentation_memberships: {
        Row: {
          accepted_at: string | null
          created_at: string
          expires_at: string
          id: string
          invited_email: string
          organization_id: string
          presentation_id: string
          revoked_at: string | null
          token_hash: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invited_email: string
          organization_id: string
          presentation_id: string
          revoked_at?: string | null
          token_hash: string
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invited_email?: string
          organization_id?: string
          presentation_id?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presentation_memberships_organization_id_presentation_id_fkey"
            columns: ["organization_id", "presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      presentation_revisions: {
        Row: {
          id: string
          organization_id: string
          presentation_id: string
          published_at: string
          published_by: string
          revision_number: number
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          organization_id: string
          presentation_id: string
          published_at?: string
          published_by: string
          revision_number: number
          snapshot: NonNullable<Json>
        }
        Update: {
          id?: string
          organization_id?: string
          presentation_id?: string
          published_at?: string
          published_by?: string
          revision_number?: number
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "presentation_revisions_organization_id_presentation_id_fkey"
            columns: ["organization_id", "presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      presentation_templates: {
        Row: {
          content: NonNullable<Json>
          description: string
          id: string
          name: string
          presentation_type: string
          schema_version: number
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          description: string
          id: string
          name: string
          presentation_type: string
          schema_version?: number
        }
        Update: {
          content?: NonNullable<Json>
          description?: string
          id?: string
          name?: string
          presentation_type?: string
          schema_version?: number
        }
        Relationships: []
      }
      presentations: {
        Row: {
          branding: NonNullable<Json>
          cover_asset_id: string | null
          created_at: string
          description: string
          draft_version: number
          id: string
          organization_id: string
          owner_id: string
          presentation_type: string
          publication_visibility: string
          published_revision_id: string | null
          status: string
          subtitle: string
          title: string
          updated_at: string
          visibility: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          branding?: NonNullable<Json>
          cover_asset_id?: string | null
          created_at?: string
          description?: string
          draft_version?: number
          id?: string
          organization_id: string
          owner_id: string
          presentation_type?: string
          publication_visibility?: string
          published_revision_id?: string | null
          status?: string
          subtitle?: string
          title: string
          updated_at?: string
          visibility?: string
          workspace_id: string
        }
        Update: {
          branding?: NonNullable<Json>
          cover_asset_id?: string | null
          created_at?: string
          description?: string
          draft_version?: number
          id?: string
          organization_id?: string
          owner_id?: string
          presentation_type?: string
          publication_visibility?: string
          published_revision_id?: string | null
          status?: string
          subtitle?: string
          title?: string
          updated_at?: string
          visibility?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "current_revision_parent"
            columns: ["id", "published_revision_id"]
            isOneToOne: false
            referencedRelation: "presentation_revisions"
            referencedColumns: ["presentation_id", "id"]
          },
          {
            foreignKeyName: "presentations_cover_asset_id_fkey"
            columns: ["cover_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presentations_organization_id_workspace_id_fkey"
            columns: ["organization_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          id: string
          monthly_price: number
          name: string
          presentation_limit: number
          provisional: boolean
          slug: string
          workspace_limit: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          monthly_price: number
          name: string
          presentation_limit: number
          provisional?: boolean
          slug: string
          workspace_limit: number
        }
        Update: {
          id?: string
          monthly_price?: number
          name?: string
          presentation_limit?: number
          provisional?: boolean
          slug?: string
          workspace_limit?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_organization_id_user_id_fkey"
            columns: ["organization_id", "user_id"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["organization_id", "user_id"]
          },
          {
            foreignKeyName: "workspace_members_organization_id_workspace_id_fkey"
            columns: ["organization_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { raw_token: string }; Returns: string }
      accept_presentation_invitation: {
        Args: { raw_token: string }
        Returns: string
      }
      authorized_presentation_asset: {
        Args: { asset: string; historical_revision?: string; target: string }
        Returns: string
      }
      create_invitation: {
        Args: {
          email_address: string
          member_role: string
          org_id: string
          target_workspace?: string
        }
        Returns: string
      }
      create_organization: { Args: { org_name: string }; Returns: string }
      invite_presentation_viewer: {
        Args: { email_address: string; target: string }
        Returns: string
      }
      media_is_pinned: { Args: { asset_path: string }; Returns: boolean }
      my_creator_organizations: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_editable_presentations: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_editable_workspaces: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_managed_organizations: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_organizations: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_viewable_presentations: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_workspaces: { Args: Record<PropertyKey, never>; Returns: string[] }
      publish_presentation: {
        Args: {
          expected_version: number
          target: string
          visibility_setting: string
        }
        Returns: string
      }
      read_presentation_asset_paths: {
        Args: { assets: string[]; historical_revision?: string; target: string }
        Returns: Json
      }
      read_presentation_draft: { Args: { target: string }; Returns: Json }
      read_published_presentation: {
        Args: { historical_revision?: string; target: string }
        Returns: Json
      }
      remove_member: {
        Args: { member_id: string; org_id: string }
        Returns: undefined
      }
      revoke_presentation_viewer: {
        Args: { membership: string }
        Returns: undefined
      }
      save_presentation_draft: {
        Args: { document: Json; expected_version: number; target: string }
        Returns: number
      }
      unpublish_presentation: { Args: { target: string }; Returns: undefined }
      validate_presentation_document: {
        Args: { doc: Json }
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
