-- =====================================================================
-- MediRoute AI — contact form messages
-- Additive only: one new table. No existing table, column or policy changes.
-- Anyone can send a message. Only admins can read messages or mark them as read.
-- =====================================================================
CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  email text NOT NULL CHECK (char_length(email) <= 254 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  organization text CHECK (char_length(organization) <= 150),
  topic text NOT NULL CHECK (topic IN ('hospital','ambulance','blood_bank','technical','other')),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','read')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_contact_messages_created ON public.contact_messages (created_at DESC);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Visitors may only fill in the form fields; status and dates are set by the database.
REVOKE ALL ON public.contact_messages FROM anon, authenticated;
GRANT INSERT (name, email, organization, topic, message) ON public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE (status) ON public.contact_messages TO authenticated;
GRANT ALL ON public.contact_messages TO service_role;

CREATE POLICY "contact anyone send" ON public.contact_messages
  FOR INSERT TO anon, authenticated WITH CHECK (status = 'new');
CREATE POLICY "contact admin read" ON public.contact_messages
  FOR SELECT TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "contact admin update" ON public.contact_messages
  FOR UPDATE TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

-- Spam limit: 3 messages an hour per email address, 100 an hour in total.
CREATE FUNCTION public.limit_contact_messages()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages
      WHERE lower(email) = lower(NEW.email) AND created_at > now() - interval '1 hour') >= 3
     OR (SELECT count(*) FROM public.contact_messages
         WHERE created_at > now() - interval '1 hour') >= 100 THEN
    RAISE EXCEPTION 'contact_rate_limit';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.limit_contact_messages() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_contact_messages_limit BEFORE INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.limit_contact_messages();
