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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      ana_atendimentos: {
        Row: {
          agente: string | null
          alerta_reforco_em: string | null
          alertou_consultor: boolean | null
          assumido_em: string | null
          canal: string | null
          como_conheceu: string | null
          consultor_responsavel: string | null
          created_at: string
          criancas: string | null
          dentro_horario_comercial: boolean | null
          destino: string | null
          fechado_em: string | null
          fechou: boolean | null
          flexibilidade_data: string | null
          hora_local: string | null
          id: string
          instance: string | null
          mensagens_agrupadas: number | null
          motivo_alerta: string | null
          motivo_perda: string | null
          nao_contatar: boolean
          nao_contatar_em: string | null
          nao_contatar_por: string | null
          necessidades_especificas: string | null
          nome: string | null
          observacoes_consultor: string | null
          onde_parou: string | null
          origem: string | null
          origem_registro: string | null
          pedido_do_lead: string | null
          pediu_preco: boolean | null
          periodo_viagem: string | null
          primeiro_contato_em: string | null
          push_name: string | null
          quantidade_pessoas: string | null
          quer_sugestoes: string | null
          reaberto_em: string | null
          reaberto_por: string | null
          resultado: string | null
          resumo_conversa: string | null
          servico: string | null
          sla_minutos: number | null
          status_operacao: string | null
          telefone: string
          ticket_id: string
          tipo: number | null
          tipo_nome: string | null
          ultima_interacao_em: string | null
          ultima_mensagem_lead: string | null
          ultima_resposta_ana: string | null
          valor_fechado: number | null
          versao_agente: string | null
        }
        Insert: {
          agente?: string | null
          alerta_reforco_em?: string | null
          alertou_consultor?: boolean | null
          assumido_em?: string | null
          canal?: string | null
          como_conheceu?: string | null
          consultor_responsavel?: string | null
          created_at?: string
          criancas?: string | null
          dentro_horario_comercial?: boolean | null
          destino?: string | null
          fechado_em?: string | null
          fechou?: boolean | null
          flexibilidade_data?: string | null
          hora_local?: string | null
          id?: string
          instance?: string | null
          mensagens_agrupadas?: number | null
          motivo_alerta?: string | null
          motivo_perda?: string | null
          nao_contatar?: boolean
          nao_contatar_em?: string | null
          nao_contatar_por?: string | null
          necessidades_especificas?: string | null
          nome?: string | null
          observacoes_consultor?: string | null
          onde_parou?: string | null
          origem?: string | null
          origem_registro?: string | null
          pedido_do_lead?: string | null
          pediu_preco?: boolean | null
          periodo_viagem?: string | null
          primeiro_contato_em?: string | null
          push_name?: string | null
          quantidade_pessoas?: string | null
          quer_sugestoes?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          resultado?: string | null
          resumo_conversa?: string | null
          servico?: string | null
          sla_minutos?: number | null
          status_operacao?: string | null
          telefone: string
          ticket_id: string
          tipo?: number | null
          tipo_nome?: string | null
          ultima_interacao_em?: string | null
          ultima_mensagem_lead?: string | null
          ultima_resposta_ana?: string | null
          valor_fechado?: number | null
          versao_agente?: string | null
        }
        Update: {
          agente?: string | null
          alerta_reforco_em?: string | null
          alertou_consultor?: boolean | null
          assumido_em?: string | null
          canal?: string | null
          como_conheceu?: string | null
          consultor_responsavel?: string | null
          created_at?: string
          criancas?: string | null
          dentro_horario_comercial?: boolean | null
          destino?: string | null
          fechado_em?: string | null
          fechou?: boolean | null
          flexibilidade_data?: string | null
          hora_local?: string | null
          id?: string
          instance?: string | null
          mensagens_agrupadas?: number | null
          motivo_alerta?: string | null
          motivo_perda?: string | null
          nao_contatar?: boolean
          nao_contatar_em?: string | null
          nao_contatar_por?: string | null
          necessidades_especificas?: string | null
          nome?: string | null
          observacoes_consultor?: string | null
          onde_parou?: string | null
          origem?: string | null
          origem_registro?: string | null
          pedido_do_lead?: string | null
          pediu_preco?: boolean | null
          periodo_viagem?: string | null
          primeiro_contato_em?: string | null
          push_name?: string | null
          quantidade_pessoas?: string | null
          quer_sugestoes?: string | null
          reaberto_em?: string | null
          reaberto_por?: string | null
          resultado?: string | null
          resumo_conversa?: string | null
          servico?: string | null
          sla_minutos?: number | null
          status_operacao?: string | null
          telefone?: string
          ticket_id?: string
          tipo?: number | null
          tipo_nome?: string | null
          ultima_interacao_em?: string | null
          ultima_mensagem_lead?: string | null
          ultima_resposta_ana?: string | null
          valor_fechado?: number | null
          versao_agente?: string | null
        }
        Relationships: []
      }
      ana_mensagens: {
        Row: {
          atendimento_id: string | null
          conteudo: string
          created_at: string
          direcao: string
          enviado_em: string
          id: string
          telefone: string
          ticket_id: string
        }
        Insert: {
          atendimento_id?: string | null
          conteudo: string
          created_at?: string
          direcao?: string
          enviado_em?: string
          id?: string
          telefone: string
          ticket_id: string
        }
        Update: {
          atendimento_id?: string | null
          conteudo?: string
          created_at?: string
          direcao?: string
          enviado_em?: string
          id?: string
          telefone?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ana_mensagens_atendimento_id_fkey"
            columns: ["atendimento_id"]
            isOneToOne: false
            referencedRelation: "ana_atendimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ana_mensagens_atendimento_id_fkey"
            columns: ["atendimento_id"]
            isOneToOne: false
            referencedRelation: "ana_leads_atuais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ana_mensagens_atendimento_id_fkey"
            columns: ["atendimento_id"]
            isOneToOne: false
            referencedRelation: "ana_leads_para_resgate"
            referencedColumns: ["id"]
          },
        ]
      }
      consultores: {
        Row: {
          ativo: boolean
          created_at: string
          email: string | null
          id: string
          nome: string
          telefone: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          email?: string | null
          id?: string
          nome: string
          telefone: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email?: string | null
          id?: string
          nome?: string
          telefone?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      ana_leads_atuais: {
        Row: {
          agente: string | null
          alertou_consultor: boolean | null
          assumido_em: string | null
          canal: string | null
          como_conheceu: string | null
          consultor_responsavel: string | null
          created_at: string | null
          criancas: string | null
          dentro_horario_comercial: boolean | null
          destino: string | null
          fechado_em: string | null
          fechou: boolean | null
          flexibilidade_data: string | null
          hora_local: string | null
          id: string | null
          instance: string | null
          mensagens_agrupadas: number | null
          motivo_alerta: string | null
          motivo_perda: string | null
          necessidades_especificas: string | null
          nome: string | null
          observacoes_consultor: string | null
          onde_parou: string | null
          origem: string | null
          origem_registro: string | null
          pedido_do_lead: string | null
          pediu_preco: boolean | null
          periodo_viagem: string | null
          primeiro_contato_em: string | null
          push_name: string | null
          quantidade_pessoas: string | null
          quer_sugestoes: string | null
          resultado: string | null
          resumo_conversa: string | null
          servico: string | null
          sla_minutos: number | null
          status_operacao: string | null
          telefone: string | null
          ticket_id: string | null
          tipo: number | null
          tipo_nome: string | null
          ultima_mensagem_lead: string | null
          ultima_resposta_ana: string | null
          valor_fechado: number | null
          versao_agente: string | null
        }
        Relationships: []
      }
      ana_leads_para_resgate: {
        Row: {
          agente: string | null
          alertou_consultor: boolean | null
          assumido_em: string | null
          canal: string | null
          como_conheceu: string | null
          consultor_responsavel: string | null
          created_at: string | null
          criancas: string | null
          dentro_horario_comercial: boolean | null
          destino: string | null
          fechado_em: string | null
          fechou: boolean | null
          flexibilidade_data: string | null
          hora_local: string | null
          id: string | null
          instance: string | null
          mensagens_agrupadas: number | null
          motivo_alerta: string | null
          motivo_perda: string | null
          necessidades_especificas: string | null
          nome: string | null
          observacoes_consultor: string | null
          onde_parou: string | null
          origem: string | null
          origem_registro: string | null
          pedido_do_lead: string | null
          pediu_preco: boolean | null
          periodo_viagem: string | null
          primeiro_contato_em: string | null
          push_name: string | null
          quantidade_pessoas: string | null
          quer_sugestoes: string | null
          resultado: string | null
          resumo_conversa: string | null
          servico: string | null
          sla_minutos: number | null
          status_operacao: string | null
          telefone: string | null
          ticket_id: string | null
          tipo: number | null
          tipo_nome: string | null
          ultima_mensagem_lead: string | null
          ultima_resposta_ana: string | null
          valor_fechado: number | null
          versao_agente: string | null
        }
        Relationships: []
      }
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
      app_role: "admin" | "consultor"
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
      app_role: ["admin", "consultor"],
    },
  },
} as const
