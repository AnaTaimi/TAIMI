ALTER TABLE public.ana_mensagens REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.ana_mensagens;