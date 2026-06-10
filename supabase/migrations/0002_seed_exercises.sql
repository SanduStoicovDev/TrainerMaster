-- Catalogo globale esercizi (user_id NULL = visibile a tutti)
insert into public.exercises (user_id, name, muscle_group, equipment) values
  -- Petto
  (null, 'Panca piana bilanciere', 'chest', 'barbell'),
  (null, 'Panca inclinata manubri', 'chest', 'dumbbell'),
  (null, 'Croci ai cavi', 'chest', 'cable'),
  (null, 'Chest press', 'chest', 'machine'),
  (null, 'Piegamenti', 'chest', 'bodyweight'),
  -- Schiena
  (null, 'Stacco da terra', 'back', 'barbell'),
  (null, 'Trazioni', 'back', 'bodyweight'),
  (null, 'Lat machine', 'back', 'machine'),
  (null, 'Rematore bilanciere', 'back', 'barbell'),
  (null, 'Rematore manubrio', 'back', 'dumbbell'),
  (null, 'Pulley basso', 'back', 'cable'),
  -- Gambe
  (null, 'Squat', 'legs', 'barbell'),
  (null, 'Leg press', 'legs', 'machine'),
  (null, 'Affondi manubri', 'legs', 'dumbbell'),
  (null, 'Stacco rumeno', 'legs', 'barbell'),
  (null, 'Leg extension', 'legs', 'machine'),
  (null, 'Leg curl', 'legs', 'machine'),
  (null, 'Hip thrust', 'legs', 'barbell'),
  (null, 'Calf raise', 'legs', 'machine'),
  -- Spalle
  (null, 'Military press', 'shoulders', 'barbell'),
  (null, 'Shoulder press manubri', 'shoulders', 'dumbbell'),
  (null, 'Alzate laterali', 'shoulders', 'dumbbell'),
  (null, 'Alzate frontali', 'shoulders', 'dumbbell'),
  (null, 'Face pull', 'shoulders', 'cable'),
  -- Braccia
  (null, 'Curl bilanciere', 'arms', 'barbell'),
  (null, 'Curl manubri', 'arms', 'dumbbell'),
  (null, 'Curl martello', 'arms', 'dumbbell'),
  (null, 'French press', 'arms', 'barbell'),
  (null, 'Pushdown ai cavi', 'arms', 'cable'),
  (null, 'Dip alle parallele', 'arms', 'bodyweight'),
  -- Core
  (null, 'Plank', 'core', 'bodyweight'),
  (null, 'Crunch', 'core', 'bodyweight'),
  (null, 'Russian twist', 'core', 'bodyweight'),
  (null, 'Leg raise', 'core', 'bodyweight'),
  (null, 'Ab wheel', 'core', 'other'),
  -- Full body / altro
  (null, 'Clean and press', 'full_body', 'barbell'),
  (null, 'Kettlebell swing', 'full_body', 'kettlebell'),
  (null, 'Burpee', 'full_body', 'bodyweight'),
  (null, 'Farmer walk', 'full_body', 'dumbbell'),
  (null, 'Box jump', 'full_body', 'other');
