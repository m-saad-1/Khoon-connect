export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<{
        id: string;
        full_name: string;
        role: "coordinator" | "donor";
        created_at: string;
        updated_at: string;
      }, "id" | "full_name">;
      hospitals: Table<{
        id: string;
        name: string;
        area: string;
        location: string;
        phone: string | null;
        created_at: string;
        updated_at: string;
      }, "name" | "area" | "location">;
      donors: Table<{
        id: string;
        full_name: string;
        phone: string;
        blood_group: Database["public"]["Enums"]["blood_group"];
        date_of_birth: string;
        weight_kg: number;
        area: string;
        location: string | null;
        last_donation_at: string | null;
        is_available: boolean;
        reliability: number;
        total_donations: number;
        preferred_language: "en" | "ur";
        user_id: string | null;
        paused: boolean;
        created_at: string;
        updated_at: string;
      }, "full_name" | "phone" | "blood_group" | "date_of_birth" | "weight_kg" | "area">;
      patients: Table<{
        id: string;
        full_name: string;
        blood_group: Database["public"]["Enums"]["blood_group"];
        condition: string;
        hospital_id: string;
        transfusion_interval_days: number;
        units_per_transfusion: number;
        next_transfusion_at: string;
        guardian_name: string | null;
        guardian_phone: string | null;
        created_at: string;
        updated_at: string;
      }, "full_name" | "blood_group" | "hospital_id" | "transfusion_interval_days" | "units_per_transfusion" | "next_transfusion_at">;
      blood_requests: Table<{
        id: string;
        patient_id: string | null;
        hospital_id: string;
        blood_group: Database["public"]["Enums"]["blood_group"];
        units_needed: number;
        units_confirmed: number;
        units_donated: number;
        urgency: Database["public"]["Enums"]["urgency"];
        needed_by: string;
        status: Database["public"]["Enums"]["request_status"];
        raw_text: string | null;
        parsed_by: "llm" | "rules" | "form";
        current_wave: number;
        current_radius_km: number;
        wave_deadline: string | null;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }, "hospital_id" | "blood_group" | "units_needed" | "urgency" | "needed_by">;
      outreach: Table<{
        id: string;
        request_id: string;
        donor_id: string;
        wave: number;
        status: Database["public"]["Enums"]["outreach_status"];
        score: number;
        reason: string;
        response_token: string;
        token_expires_at: string;
        responded_at: string | null;
        created_at: string;
        updated_at: string;
      }, "request_id" | "donor_id" | "wave" | "score" | "reason" | "response_token" | "token_expires_at">;
      messages: Table<{
        id: string;
        donor_id: string;
        request_id: string;
        channel: "simulator" | "whatsapp";
        body: string;
        language: "en" | "ur";
        status: "queued" | "sent" | "failed";
        sent_at: string | null;
        created_at: string;
        updated_at: string;
      }, "donor_id" | "request_id" | "body" | "language">;
      agent_events: Table<{
        id: string;
        request_id: string | null;
        patient_id: string | null;
        type: string;
        title: string;
        detail: string;
        metadata: Json;
        created_at: string;
        updated_at: string;
      }, "type" | "title" | "detail">;
      rotation_slots: Table<{
        id: string;
        patient_id: string;
        scheduled_for: string;
        unit_index: number;
        primary_donor_id: string | null;
        backup_donor_ids: string[];
        request_id: string | null;
        status: string;
        created_at: string;
        updated_at: string;
      }, "patient_id" | "scheduled_for" | "unit_index">;
      settings: Table<{
        id: number;
        demo_mode: boolean;
        auto_simulate_replies: boolean;
        accept_probability: number;
        min_age_years: number;
        max_age_years: number;
        min_weight_kg: number;
        min_donation_interval_days: number;
        anti_spam_days: number;
        quiet_hours_start: number;
        quiet_hours_end: number;
        app_url: string;
        created_at: string;
        updated_at: string;
      }, never>;
    };
    Views: {
      donors_public: {
        Row: {
          id: string;
          first_name: string;
          blood_group: Database["public"]["Enums"]["blood_group"];
          area: string;
          latitude: number | null;
          longitude: number | null;
        };
        Relationships: [];
      };
      hospitals_public: {
        Row: {
          id: string;
          name: string;
          area: string;
          latitude: number | null;
          longitude: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      compatible_groups: {
        Args: { recipient: Database["public"]["Enums"]["blood_group"] };
        Returns: Database["public"]["Enums"]["blood_group"][];
      };
      rank_donors: {
        Args: { p_request_id: string; p_radius_km: number; p_max_count: number };
        Returns: {
          donor_id: string;
          score: number;
          reason: string;
          distance_km: number;
        }[];
      };
      start_wave: { Args: { p_request_id: string }; Returns: number };
      respond_to_outreach: {
        Args: { p_token: string; p_answer: string };
        Returns: Json;
      };
      get_outreach_by_token: {
        Args: { p_token: string };
        Returns: Json;
      };
      agent_tick: { Args: Record<string, never>; Returns: number };
      mark_donation: {
        Args: { p_outreach_id: string; p_outcome: string };
        Returns: Json;
      };
      plan_rotation: {
        Args: { p_patient_id: string; p_horizon_days?: number };
        Returns: number;
      };
      open_due_rotation_requests: {
        Args: Record<string, never>;
        Returns: number;
      };
      reset_demo: { Args: Record<string, never>; Returns: undefined };
      get_public_stats: {
        Args: Record<string, never>;
        Returns: {
          donors: number;
          fulfilled: number;
          avg_minutes_to_confirm: number;
        }[];
      };
      trigger_next_transfusion_now: {
        Args: { p_patient_id: string };
        Returns: string;
      };
      transition_request: {
        Args: {
          p_request_id: string;
          p_status: Database["public"]["Enums"]["request_status"];
        };
        Returns: undefined;
      };
    };
    Enums: {
      blood_group: "O-" | "O+" | "A-" | "A+" | "B-" | "B+" | "AB-" | "AB+";
      urgency: "critical" | "urgent" | "scheduled";
      request_status:
        | "new"
        | "matching"
        | "outreach"
        | "confirmed"
        | "fulfilled"
        | "needs_human"
        | "expired"
        | "cancelled";
      outreach_status:
        | "queued"
        | "sent"
        | "accepted"
        | "declined"
        | "no_response"
        | "cancelled"
        | "donated"
        | "no_show";
    };
    CompositeTypes: Record<string, never>;
  };
};
