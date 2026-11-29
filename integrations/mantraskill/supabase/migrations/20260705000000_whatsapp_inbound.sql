-- Inbound WhatsApp log for MantraSkill CS (edge function whatsapp-inbound)
CREATE TABLE IF NOT EXISTS public.whatsapp_inbound (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jid text NOT NULL,
  phone text,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  auto_reply text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_inbound_created_at_idx ON public.whatsapp_inbound (created_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_inbound_phone_idx ON public.whatsapp_inbound (phone);

ALTER TABLE public.whatsapp_inbound ENABLE ROW LEVEL SECURITY;

-- Admin read only (service role bypasses RLS)
CREATE POLICY "admin_select_whatsapp_inbound"
  ON public.whatsapp_inbound FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));
