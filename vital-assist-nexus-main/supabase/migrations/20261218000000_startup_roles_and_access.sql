-- =====================================================================
-- MediRoute AI — production access model
--  1. Storage buckets the app already uses
--  2. Organisation link on profiles (which hospital / blood bank a staff user belongs to)
--  3. Role requests + admin approval (signup never grants elevated roles directly)
--  4. Role-scoped read/update policies so staff dashboards see the data they need
-- Additive only: no existing table, column or policy is dropped.
-- =====================================================================

-- 1. STORAGE BUCKETS ---------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('medical-records', 'medical-records', false),
       ('avatars', 'avatars', false)
ON CONFLICT (id) DO NOTHING;

-- 2. ORGANISATION LINK -------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS org_type text CHECK (org_type IN ('hospital','blood_bank','ambulance'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS org_id uuid;
ALTER TABLE public.hospitals   ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;
ALTER TABLE public.blood_banks ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;

-- Helper: does the current user hold any of the given roles?
CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid, _roles public.app_role[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = ANY(_roles)) $$;
REVOKE EXECUTE ON FUNCTION public.has_any_role(uuid, public.app_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid, public.app_role[]) TO authenticated;
-- RLS policies call has_role() as the signed-in user, so it must stay executable for them.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

-- 3. ROLE REQUESTS -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.role_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  requested_role public.app_role NOT NULL CHECK (requested_role <> 'patient'),
  organization_name text,
  org_id uuid,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_role_request_pending ON public.role_requests(user_id) WHERE status = 'pending';
GRANT SELECT, INSERT, UPDATE ON public.role_requests TO authenticated;
GRANT ALL ON public.role_requests TO service_role;
ALTER TABLE public.role_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "role_req self read"   ON public.role_requests FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "role_req self insert" ON public.role_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending' AND reviewed_by IS NULL);
CREATE POLICY "role_req admin update" ON public.role_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_role_req_updated BEFORE UPDATE ON public.role_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- When an admin approves a request: swap the user's role and link their organisation.
CREATE OR REPLACE FUNCTION public.apply_role_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.user_id AND role <> NEW.requested_role;
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.user_id, NEW.requested_role)
      ON CONFLICT (user_id, role) DO NOTHING;
    UPDATE public.profiles
       SET org_type = CASE NEW.requested_role WHEN 'hospital' THEN 'hospital' WHEN 'blood_bank' THEN 'blood_bank' WHEN 'ambulance' THEN 'ambulance' ELSE NULL END,
           org_id = NEW.org_id
     WHERE user_id = NEW.user_id;
    INSERT INTO public.notifications (user_id, title, body, kind)
    VALUES (NEW.user_id, 'Access approved', 'Your ' || replace(NEW.requested_role::text,'_',' ') || ' access has been approved. Sign in again to open your dashboard.', 'system');
  ELSIF NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM 'rejected' THEN
    INSERT INTO public.notifications (user_id, title, body, kind)
    VALUES (NEW.user_id, 'Access request declined', COALESCE(NEW.review_note, 'Contact the MediRoute admin team for details.'), 'system');
  END IF;
  IF NEW.status <> 'pending' AND NEW.reviewed_at IS NULL THEN
    NEW.reviewed_at := now();
    NEW.reviewed_by := auth.uid();
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.apply_role_request() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_apply_role_request BEFORE UPDATE ON public.role_requests FOR EACH ROW EXECUTE FUNCTION public.apply_role_request();

-- Signup: still always 'patient', but a non-patient choice now files a pending request for admin review.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE wanted text := NEW.raw_user_meta_data->>'role';
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name, avatar_url, provider, last_login)
  VALUES (
    NEW.id, NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_app_meta_data->>'provider','email'),
    now()
  ) ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_settings (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;

  -- SECURITY: always assign 'patient' at signup. Elevated roles must be approved by an admin.
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'patient'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF wanted IN ('hospital','ambulance','blood_bank','admin') THEN
    INSERT INTO public.role_requests (user_id, requested_role, organization_name)
    VALUES (NEW.id, wanted::public.app_role, NEW.raw_user_meta_data->>'organization')
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.notifications (user_id, title, body, kind)
  VALUES (NEW.id, 'Welcome to MediRoute', 'Your account is ready. Complete your medical profile for faster emergency response.', 'system');

  RETURN NEW;
END; $$;

-- 4. ROLE-SCOPED ACCESS -------------------------------------------------
-- Admin can see every profile (user management); staff can see patients linked to SOS they handle.
CREATE POLICY "profiles admin read" ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "profiles staff read sos patients" ON public.profiles FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['hospital','ambulance']::public.app_role[])
         AND EXISTS (SELECT 1 FROM public.sos_requests s WHERE s.user_id = profiles.user_id AND s.status NOT IN ('completed','cancelled')));

-- Emergency staff (hospital, ambulance, admin) see and progress SOS cases.
CREATE POLICY "sos staff read" ON public.sos_requests FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['hospital','ambulance','admin']::public.app_role[]));
CREATE POLICY "sos staff update" ON public.sos_requests FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['hospital','ambulance','admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['hospital','ambulance','admin']::public.app_role[]));

-- Hospitals see triage reports (to prepare for incoming patients); admin sees aggregates.
CREATE POLICY "triage staff read" ON public.triage_reports FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['hospital','admin']::public.app_role[]));
CREATE POLICY "appt admin read" ON public.appointments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "blood_req staff update" ON public.blood_requests FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['blood_bank','hospital','admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['blood_bank','hospital','admin']::public.app_role[]));
CREATE POLICY "logs admin read" ON public.activity_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

-- Realtime for the new table
ALTER TABLE public.role_requests REPLICA IDENTITY FULL;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.role_requests;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
