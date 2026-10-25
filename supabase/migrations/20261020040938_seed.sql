-- Lookup data (specification section 2). Option lists are editable by the admin afterwards.

insert into public.categories (key, name, allows_online, sort) values
  ('event_services', 'Event Services', false, 1),
  ('event_prep', 'Event Prep', true, 2),
  ('vendor_support', 'Vendor Support', true, 3);

insert into public.price_plans (key, name, amount_lkr, period_months, free_until) values
  ('vendor_standard', 'Standard listing', 6000, 6, null),
  ('academy_standard', 'Academy listing', 6000, 6, '2026-11-28');

insert into public.vendor_types (category_id, key, name, plural, price_plan_id, has_gender, extended_languages, sort)
select c.id, t.key, t.name, t.plural, p.id, t.has_gender, t.ext, t.sort
from (values
  ('event_services', 'band', 'Band', 'Bands', 'vendor_standard', false, false, 1),
  ('event_services', 'soloist', 'Soloist', 'Soloists', 'vendor_standard', false, false, 2),
  ('event_services', 'dj', 'Disc Jockey', 'DJs', 'vendor_standard', false, false, 3),
  ('event_services', 'compere', 'Compere (Emcee)', 'Emcees', 'vendor_standard', false, false, 4),
  ('event_services', 'dancer', 'Dancer', 'Dancers', 'vendor_standard', false, false, 5),
  ('event_services', 'photographer', 'Photographer', 'Photography', 'vendor_standard', false, false, 6),
  ('event_services', 'videographer', 'Videographer', 'Videography', 'vendor_standard', false, false, 7),
  ('event_services', 'makeup_artist', 'Makeup Artist', 'Makeup artists', 'vendor_standard', false, false, 8),
  ('event_services', 'cake_artist', 'Cake Artist', 'Cake artists', 'vendor_standard', false, false, 9),
  ('event_services', 'florist', 'Florist', 'Florists', 'vendor_standard', false, false, 10),
  ('event_services', 'caterer', 'Caterer', 'Caterers', 'vendor_standard', false, false, 11),
  ('event_services', 'sound_lighting', 'Sound and Lighting', 'Sound and lighting', 'vendor_standard', false, false, 12),
  ('event_services', 'bridal_wear', 'Bridal and Groom Wear', 'Wedding wear', 'vendor_standard', false, false, 13),
  ('event_services', 'transport', 'Transport', 'Transport', 'vendor_standard', false, false, 14),
  ('event_services', 'venue', 'Venue', 'Venues', 'vendor_standard', false, false, 15),
  ('event_prep', 'physical_fitness', 'Physical fitness', 'Physical fitness', 'vendor_standard', true, false, 1),
  ('event_prep', 'mental_fitness', 'Mental fitness', 'Mental fitness', 'vendor_standard', true, false, 2),
  ('event_prep', 'skin_care', 'Skin care', 'Skin care', 'vendor_standard', true, false, 3),
  ('event_prep', 'dental_care', 'Dental care', 'Dental care', 'vendor_standard', true, false, 4),
  ('vendor_support', 'academy', 'Academy', 'Academies', 'academy_standard', false, true, 1),
  ('vendor_support', 'coach', 'Coach', 'Coaches', 'vendor_standard', true, false, 2)
) as t (cat, key, name, plural, plan, has_gender, ext, sort)
join public.categories c on c.key = t.cat
join public.price_plans p on p.key = t.plan;

insert into public.attribute_defs (key, label, kind, required) values
  ('venue_type', 'Venue type', 'single', true),
  ('capacity', 'Guest capacity', 'single', true),
  ('setting', 'Setting', 'single', true),
  ('catering', 'Catering', 'multi', false),
  ('specialty', 'Specialties', 'multi', true),
  ('goal', 'Goals', 'multi', false),
  ('session_format', 'Session format', 'multi', true),
  ('provider_type', 'Provider type', 'single', true),
  ('taught', 'What is taught', 'multi', true),
  ('subject', 'Subjects', 'multi', true),
  ('level', 'Levels', 'multi', false),
  ('format', 'Format', 'multi', true),
  ('class_type', 'Class type', 'multi', false);

insert into public.type_attributes (vendor_type_id, attribute_def_id, sort, filterable, label)
select t.id, d.id, x.sort, true, x.label
from (values
  ('venue', 'venue_type', 1, null),
  ('venue', 'capacity', 2, null),
  ('venue', 'setting', 3, null),
  ('venue', 'catering', 4, null),
  ('physical_fitness', 'specialty', 1, null),
  ('physical_fitness', 'goal', 2, null),
  ('physical_fitness', 'session_format', 3, null),
  ('mental_fitness', 'specialty', 1, null),
  ('mental_fitness', 'goal', 2, null),
  ('mental_fitness', 'session_format', 3, null),
  ('skin_care', 'specialty', 1, null),
  ('skin_care', 'goal', 2, null),
  ('skin_care', 'session_format', 3, null),
  ('dental_care', 'specialty', 1, null),
  ('dental_care', 'goal', 2, null),
  ('dental_care', 'session_format', 3, null),
  ('academy', 'provider_type', 1, null),
  ('academy', 'taught', 2, 'What is taught'),
  ('academy', 'level', 3, null),
  ('academy', 'format', 4, 'Format'),
  ('academy', 'class_type', 5, 'Course type'),
  ('coach', 'subject', 1, null),
  ('coach', 'level', 2, null),
  ('coach', 'class_type', 3, 'Class type'),
  ('coach', 'format', 4, 'Mode')
) as x (type_key, def_key, sort, label)
join public.vendor_types t on t.key = x.type_key
join public.attribute_defs d on d.key = x.def_key;

insert into public.attribute_options (attribute_def_id, vendor_type_id, value, label, sort)
select d.id, t.id, x.value, x.label, x.sort
from (values
  -- Venue
  ('venue', 'venue_type', 'hotel', 'Hotel', 1),
  ('venue', 'venue_type', 'banquet_hall', 'Banquet hall', 2),
  ('venue', 'venue_type', 'garden', 'Garden or lawn', 3),
  ('venue', 'venue_type', 'beach', 'Beach venue', 4),
  ('venue', 'venue_type', 'resort', 'Resort or villa', 5),
  ('venue', 'venue_type', 'restaurant', 'Restaurant', 6),
  ('venue', 'venue_type', 'community_hall', 'Community or church hall', 7),
  ('venue', 'venue_type', 'other', 'Other', 8),
  ('venue', 'capacity', 'up_to_50', 'Up to 50 guests', 1),
  ('venue', 'capacity', 'c51_100', '51 to 100 guests', 2),
  ('venue', 'capacity', 'c101_200', '101 to 200 guests', 3),
  ('venue', 'capacity', 'c201_400', '201 to 400 guests', 4),
  ('venue', 'capacity', 'c401_800', '401 to 800 guests', 5),
  ('venue', 'capacity', 'over_800', 'Over 800 guests', 6),
  ('venue', 'setting', 'indoor', 'Indoor', 1),
  ('venue', 'setting', 'outdoor', 'Outdoor', 2),
  ('venue', 'setting', 'both', 'Indoor and outdoor', 3),
  ('venue', 'catering', 'in_house', 'In-house catering', 1),
  ('venue', 'catering', 'outside_allowed', 'Outside caterers allowed', 2),
  -- Physical fitness
  ('physical_fitness', 'specialty', 'personal_training', 'Personal training', 1),
  ('physical_fitness', 'specialty', 'yoga', 'Yoga', 2),
  ('physical_fitness', 'specialty', 'pilates', 'Pilates', 3),
  ('physical_fitness', 'specialty', 'strength', 'Strength and conditioning', 4),
  ('physical_fitness', 'specialty', 'weight_loss', 'Weight loss coaching', 5),
  ('physical_fitness', 'specialty', 'zumba', 'Zumba and dance fitness', 6),
  ('physical_fitness', 'specialty', 'boxing', 'Boxing and martial arts', 7),
  ('physical_fitness', 'specialty', 'swimming', 'Swimming', 8),
  ('physical_fitness', 'specialty', 'sports_performance', 'Sports performance', 9),
  ('physical_fitness', 'specialty', 'rehab', 'Rehab and mobility', 10),
  ('physical_fitness', 'specialty', 'natal', 'Prenatal and postnatal', 11),
  ('physical_fitness', 'specialty', 'seniors', 'Seniors fitness', 12),
  ('physical_fitness', 'specialty', 'nutrition', 'Nutrition coaching', 13),
  ('physical_fitness', 'specialty', 'gym', 'Gym and fitness centre', 14),
  ('physical_fitness', 'goal', 'lose_weight', 'Lose weight', 1),
  ('physical_fitness', 'goal', 'build_strength', 'Build strength', 2),
  ('physical_fitness', 'goal', 'get_flexible', 'Get flexible', 3),
  ('physical_fitness', 'goal', 'wedding_fitness', 'Wedding fitness', 4),
  ('physical_fitness', 'goal', 'recover_injury', 'Recover from injury', 5),
  ('physical_fitness', 'goal', 'active_after_50', 'Stay active after 50', 6),
  ('physical_fitness', 'goal', 'train_sport', 'Train for a sport', 7),
  ('physical_fitness', 'session_format', 'studio', 'In person at a gym or studio', 1),
  ('physical_fitness', 'session_format', 'home', 'Home visit', 2),
  ('physical_fitness', 'session_format', 'online', 'Online live', 3),
  ('physical_fitness', 'session_format', 'group', 'Group class', 4),
  -- Mental fitness
  ('mental_fitness', 'specialty', 'meditation', 'Meditation and mindfulness', 1),
  ('mental_fitness', 'specialty', 'stress_management', 'Stress management coaching', 2),
  ('mental_fitness', 'specialty', 'breathwork', 'Breathwork', 3),
  ('mental_fitness', 'specialty', 'counselling', 'Counselling', 4),
  ('mental_fitness', 'specialty', 'life_coaching', 'Life and confidence coaching', 5),
  ('mental_fitness', 'goal', 'reduce_stress', 'Reduce stress', 1),
  ('mental_fitness', 'goal', 'calm_nerves', 'Calm nerves before the big day', 2),
  ('mental_fitness', 'goal', 'sleep_better', 'Sleep better', 3),
  ('mental_fitness', 'goal', 'build_confidence', 'Build confidence', 4),
  ('mental_fitness', 'session_format', 'studio', 'In person at a gym or studio', 1),
  ('mental_fitness', 'session_format', 'home', 'Home visit', 2),
  ('mental_fitness', 'session_format', 'online', 'Online live', 3),
  ('mental_fitness', 'session_format', 'group', 'Group class', 4),
  -- Skin care
  ('skin_care', 'specialty', 'facials', 'Facials', 1),
  ('skin_care', 'specialty', 'bridal_skin', 'Bridal skin preparation', 2),
  ('skin_care', 'specialty', 'acne', 'Acne treatment', 3),
  ('skin_care', 'specialty', 'pigmentation', 'Pigmentation and even tone', 4),
  ('skin_care', 'specialty', 'hydration', 'Hydration therapy', 5),
  ('skin_care', 'specialty', 'dermatology', 'Dermatology consultation', 6),
  ('skin_care', 'goal', 'glowing_skin', 'Glowing skin for the day', 1),
  ('skin_care', 'goal', 'clear_acne', 'Clear acne', 2),
  ('skin_care', 'goal', 'even_tone', 'Even skin tone', 3),
  ('skin_care', 'goal', 'calm_sensitive', 'Calm sensitive skin', 4),
  ('skin_care', 'session_format', 'clinic', 'At a clinic or studio', 1),
  -- Dental care
  ('dental_care', 'specialty', 'general', 'General dentistry', 1),
  ('dental_care', 'specialty', 'cosmetic', 'Cosmetic dentistry', 2),
  ('dental_care', 'specialty', 'orthodontics', 'Orthodontics', 3),
  ('dental_care', 'goal', 'whitening', 'Teeth whitening', 1),
  ('dental_care', 'goal', 'close_gaps', 'Close gaps', 2),
  ('dental_care', 'goal', 'fillings', 'Tooth fillings', 3),
  ('dental_care', 'goal', 'root_canal', 'Root canal', 4),
  ('dental_care', 'goal', 'scaling', 'Scaling and polishing', 5),
  ('dental_care', 'goal', 'pain_free', 'Fix tooth pain before the big day', 6),
  ('dental_care', 'goal', 'veneers', 'Veneers and smile makeover', 7),
  ('dental_care', 'goal', 'braces', 'Braces and aligners', 8),
  ('dental_care', 'goal', 'crowns', 'Crowns and bridges', 9),
  ('dental_care', 'goal', 'checkup', 'Dental check-up', 10),
  ('dental_care', 'session_format', 'clinic', 'At a clinic or studio', 1),
  -- Academy
  ('academy', 'provider_type', 'academy', 'Academy', 1),
  ('academy', 'provider_type', 'association', 'Association', 2),
  ('academy', 'provider_type', 'institute', 'Institute', 3),
  ('academy', 'provider_type', 'organisation', 'Organisation', 4),
  ('academy', 'taught', 'emcee', 'Emcee and compere', 1),
  ('academy', 'taught', 'makeup', 'Makeup artist', 2),
  ('academy', 'taught', 'photographer', 'Photographer', 3),
  ('academy', 'taught', 'videographer', 'Videographer', 4),
  ('academy', 'taught', 'musician', 'Musician', 5),
  ('academy', 'taught', 'soloist', 'Soloist', 6),
  ('academy', 'taught', 'band', 'Band', 7),
  ('academy', 'taught', 'dj', 'DJ', 8),
  ('academy', 'taught', 'cake_artist', 'Cake artist', 9),
  ('academy', 'taught', 'florist', 'Florist', 10),
  ('academy', 'taught', 'personal_training', 'Personal training', 11),
  ('academy', 'taught', 'yoga_pilates', 'Yoga and pilates', 12),
  ('academy', 'taught', 'group_fitness', 'Group fitness instruction', 13),
  ('academy', 'taught', 'nutrition', 'Nutrition and wellness coaching', 14),
  ('academy', 'taught', 'teaching', 'Teaching and lecturing skills', 15),
  ('academy', 'taught', 'online_teaching', 'Online teaching and tutoring', 16),
  ('academy', 'taught', 'exam_coaching', 'Exam and curriculum coaching', 17),
  ('academy', 'taught', 'other_vendors', 'Other event vendors', 18),
  ('academy', 'level', 'beginner', 'Beginner', 1),
  ('academy', 'level', 'intermediate', 'Intermediate', 2),
  ('academy', 'level', 'advanced', 'Advanced', 3),
  ('academy', 'format', 'in_person', 'In person', 1),
  ('academy', 'format', 'online', 'Online', 2),
  ('academy', 'format', 'hybrid', 'Hybrid', 3),
  ('academy', 'class_type', 'full_course', 'Full course', 1),
  ('academy', 'class_type', 'certification', 'Certification', 2),
  ('academy', 'class_type', 'short_workshop', 'Short workshop', 3),
  ('academy', 'class_type', 'mentoring', 'One-to-one mentoring', 4),
  -- Coach
  ('coach', 'subject', 'singing', 'Singing and vocal training', 1),
  ('coach', 'subject', 'piano', 'Piano and keyboard', 2),
  ('coach', 'subject', 'guitar', 'Guitar', 3),
  ('coach', 'subject', 'violin', 'Violin and strings', 4),
  ('coach', 'subject', 'drums', 'Drums and percussion', 5),
  ('coach', 'subject', 'other_instruments', 'Other instruments', 6),
  ('coach', 'subject', 'elocution', 'Elocution and speech', 7),
  ('coach', 'subject', 'drama', 'Drama and acting', 8),
  ('coach', 'subject', 'emceeing', 'Emceeing and compering', 9),
  ('coach', 'subject', 'public_speaking', 'Public speaking', 10),
  ('coach', 'level', 'beginner', 'Beginner', 1),
  ('coach', 'level', 'intermediate', 'Intermediate', 2),
  ('coach', 'level', 'advanced', 'Advanced', 3),
  ('coach', 'level', 'graded_exam', 'Graded exam preparation', 4),
  ('coach', 'class_type', 'individual', 'Individual', 1),
  ('coach', 'class_type', 'group', 'Group', 2),
  ('coach', 'format', 'in_person', 'In person', 1),
  ('coach', 'format', 'online', 'Online live', 2),
  ('coach', 'format', 'hybrid', 'Hybrid (online and in person)', 3)
) as x (type_key, def_key, value, label, sort)
join public.vendor_types t on t.key = x.type_key
join public.attribute_defs d on d.key = x.def_key;

insert into public.locations (country, name, is_online, sort)
select 'Sri Lanka', n, false, row_number() over (order by n)
from unnest(array[
  'Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota', 'Jaffna',
  'Kalutara', 'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala',
  'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee', 'Vavuniya',
  'Bentota', 'Beruwala', 'Hikkaduwa', 'Negombo'
]) n;

insert into public.locations (country, name, is_online, sort) values
  ('Australia', 'Melbourne', false, 101),
  ('Australia', 'Sydney', false, 102),
  ('United Kingdom', 'London', false, 201),
  ('Online', 'Online, any country', true, 301);

insert into public.languages (name, extended, sort) values
  ('English', false, 1),
  ('Sinhala', false, 2),
  ('Tamil', false, 3),
  ('Hindi', true, 4),
  ('Arabic', true, 5),
  ('Spanish', true, 6),
  ('French', true, 7);

insert into public.settings (key, value) values
  ('booking_horizon_months', '24'),
  ('rate_limit_email_per_hour', '5'),
  ('rate_limit_ip_per_hour', '20'),
  ('duplicate_window_minutes', '10'),
  ('support_email', '"ruvindya@mentspire.com"'),
  ('email_max_retries', '3');
