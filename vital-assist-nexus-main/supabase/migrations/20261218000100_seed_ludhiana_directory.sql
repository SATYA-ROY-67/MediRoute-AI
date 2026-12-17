-- Starter directory for Ludhiana, Punjab.
-- Names and areas are real facilities (Punjab SACS licensed blood-centre lists, hospital listings).
-- Map coordinates are approximate, and bed / inventory figures are SAMPLE values (is_sample = true)
-- until hospital or blood-bank staff update them from their dashboards.
INSERT INTO public.hospitals (name, city, address, icu_beds_free, icu_beds_total, general_beds_free, general_beds_total, doctors_on_duty, emergency_queue, rating, specialties, lat, lng, is_sample)
SELECT * FROM (VALUES
  ('Dayanand Medical College & Hospital (DMCH)', 'Ludhiana', 'Civil Lines, Tagore Nagar, Ludhiana 141001', 6, 40, 48, 600, 38, 7, 4.6, ARRAY['Emergency','Cardiology','Neurology','Trauma','Oncology'], 30.9105, 75.8255, true),
  ('Hero DMC Heart Institute', 'Ludhiana', 'Tagore Nagar, Ludhiana 141001', 4, 24, 20, 150, 14, 3, 4.7, ARRAY['Cardiology','Cardiac Surgery'], 30.9093, 75.8237, true),
  ('Christian Medical College & Hospital (CMC)', 'Ludhiana', 'Brown Road, Ludhiana 141008', 5, 36, 40, 550, 32, 6, 4.5, ARRAY['Emergency','Neurology','Pediatrics','Orthopedics'], 30.9085, 75.8530, true),
  ('Satguru Partap Singh (SPS) Hospitals', 'Ludhiana', 'Sherpur Chowk, GT Road, Ludhiana 141003', 7, 30, 35, 350, 26, 5, 4.6, ARRAY['Emergency','Cardiology','Nephrology','Gastroenterology'], 30.8738, 75.8800, true),
  ('Fortis Hospital Ludhiana', 'Ludhiana', 'Chandigarh Road, Mundian Kalan, Ludhiana 141010', 5, 28, 30, 259, 22, 4, 4.5, ARRAY['Emergency','Neurology','Oncology','Orthopedics'], 30.9020, 75.9400, true),
  ('Deep Hospital', 'Ludhiana', 'Model Town, Ludhiana 141002', 3, 12, 15, 70, 10, 2, 4.4, ARRAY['Pediatrics','General Medicine','Emergency'], 30.8862, 75.8385, true),
  ('Mohandai Oswal Hospital', 'Ludhiana', 'Sherpur Bypass, GT Road, Ludhiana 141009', 4, 20, 25, 250, 16, 3, 4.3, ARRAY['Oncology','General Surgery','Emergency'], 30.8640, 75.8935, true),
  ('Civil Hospital Ludhiana', 'Ludhiana', 'Civil Hospital Road, Field Ganj, Ludhiana 141008', 2, 10, 60, 300, 18, 9, 3.9, ARRAY['Emergency','General Medicine','Trauma'], 30.9058, 75.8505, true)
) AS v(name, city, address, icu_beds_free, icu_beds_total, general_beds_free, general_beds_total, doctors_on_duty, emergency_queue, rating, specialties, lat, lng, is_sample)
WHERE NOT EXISTS (SELECT 1 FROM public.hospitals h WHERE h.name = v.name);

INSERT INTO public.blood_banks (name, city, inventory, critical_requests, lat, lng, is_sample)
SELECT * FROM (VALUES
  ('Blood Centre, Civil Hospital Ludhiana', 'Ludhiana', '{"A+":18,"A-":3,"B+":24,"B-":4,"AB+":9,"AB-":1,"O+":30,"O-":5}'::jsonb, 2, 30.9056, 75.8510, true),
  ('DMC & Hospital Blood Centre', 'Ludhiana', '{"A+":26,"A-":5,"B+":31,"B-":6,"AB+":12,"AB-":2,"O+":40,"O-":7}'::jsonb, 1, 30.9108, 75.8262, true),
  ('CMC & Brown Memorial Hospital Blood Centre', 'Ludhiana', '{"A+":20,"A-":4,"B+":22,"B-":3,"AB+":8,"AB-":1,"O+":28,"O-":4}'::jsonb, 1, 30.9082, 75.8536, true),
  ('Indian Red Cross Society Blood Centre', 'Ludhiana', '{"A+":14,"A-":2,"B+":17,"B-":2,"AB+":6,"AB-":0,"O+":21,"O-":3}'::jsonb, 0, 30.9040, 75.8470, true),
  ('Mohandai Oswal Hospital Blood Centre', 'Ludhiana', '{"A+":12,"A-":2,"B+":15,"B-":2,"AB+":5,"AB-":1,"O+":19,"O-":2}'::jsonb, 0, 30.8642, 75.8940, true)
) AS v(name, city, inventory, critical_requests, lat, lng, is_sample)
WHERE NOT EXISTS (SELECT 1 FROM public.blood_banks b WHERE b.name = v.name);
