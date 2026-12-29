CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS floral;
CREATE SEQUENCE IF NOT EXISTS floral.record_no_seq START 1;
CREATE TABLE IF NOT EXISTS floral.app_user (
  user_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), username text UNIQUE NOT NULL,
  display_name text NOT NULL, password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('collector','botanist','chief','system_admin')),
  secondary_role text CHECK (secondary_role IN ('collector','botanist','chief') OR secondary_role IS NULL),
  is_active boolean NOT NULL DEFAULT true, failed_logins int NOT NULL DEFAULT 0,
  locked_until timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE IF NOT EXISTS floral.taxon_id_seq START 1;
CREATE TABLE IF NOT EXISTS floral.taxon (
  taxon_id bigint PRIMARY KEY DEFAULT nextval('floral.taxon_id_seq'), plant_name_id text, ipni_id text, powo_id text, rank text NOT NULL,
  family text, genus text, species text, scientific_name text NOT NULL, taxon_status text,
  accepted_taxon_id bigint REFERENCES floral.taxon(taxon_id), lifeform_description text,
  origin text, is_invasive boolean, endemic boolean, rare boolean, iucn_category text,
  common_name text, local_name text, status_entered_by uuid REFERENCES floral.app_user(user_id),
  status_entered_at timestamptz, status_confirmed_by uuid REFERENCES floral.app_user(user_id), status_confirmed_at timestamptz
);
CREATE TABLE IF NOT EXISTS floral.plant (
  plant_uuid uuid PRIMARY KEY DEFAULT gen_random_uuid(), record_no text UNIQUE NOT NULL DEFAULT ('FL-'||lpad(nextval('floral.record_no_seq')::text,6,'0')),
  project_id integer, plot_id integer, geom geometry(PointZ,4326), gps_accuracy_m numeric, altitude_m numeric,
  country text NOT NULL DEFAULT 'India', state text NOT NULL, district text NOT NULL, location_text text NOT NULL,
  forest_division text, forest_range text, beat text, habitat_type text NOT NULL, habit text,
  origin text, is_invasive boolean, plant_count integer NOT NULL DEFAULT 1 CHECK (plant_count>0),
  taxon_id bigint REFERENCES floral.taxon(taxon_id), name_level text NOT NULL DEFAULT 'Unknown',
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Confirmed','Returned')),
  flag_reason text, confirmed_by uuid REFERENCES floral.app_user(user_id), confirmed_at timestamptz,
  self_confirmed boolean NOT NULL DEFAULT false, collected_by uuid REFERENCES floral.app_user(user_id), collected_on date NOT NULL,
  entered_by uuid REFERENCES floral.app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES floral.app_user(user_id), updated_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'dashboard', merged_into uuid REFERENCES floral.plant(plant_uuid),
  is_deleted boolean NOT NULL DEFAULT false, deleted_by uuid REFERENCES floral.app_user(user_id),
  deleted_at timestamptz, delete_reason text, legacy_fid integer, legacy_uuid text, other_observation boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS plant_geom_gix ON floral.plant USING gist(geom);
CREATE INDEX IF NOT EXISTS plant_status_idx ON floral.plant(status);
CREATE INDEX IF NOT EXISTS plant_district_idx ON floral.plant(district);
CREATE TABLE IF NOT EXISTS floral.observation (
  observation_uuid uuid PRIMARY KEY DEFAULT gen_random_uuid(), plant_uuid uuid NOT NULL REFERENCES floral.plant(plant_uuid),
  observed_by uuid NOT NULL REFERENCES floral.app_user(user_id), observed_at timestamptz NOT NULL DEFAULT now(),
  flowering boolean, fruiting boolean, condition text, height_m numeric, girth_cm numeric,
  plant_count integer, note text
);
CREATE TABLE IF NOT EXISTS floral.photo (
  photo_uuid uuid PRIMARY KEY DEFAULT gen_random_uuid(), plant_uuid uuid NOT NULL REFERENCES floral.plant(plant_uuid),
  observation_uuid uuid REFERENCES floral.observation(observation_uuid), part text NOT NULL DEFAULT 'Not set',
  file_path text NOT NULL, is_reference boolean NOT NULL DEFAULT false, credit text,
  added_by uuid REFERENCES floral.app_user(user_id), added_at timestamptz NOT NULL DEFAULT now(),
  is_deleted boolean NOT NULL DEFAULT false, deleted_by uuid REFERENCES floral.app_user(user_id), deleted_at timestamptz
);
CREATE TABLE IF NOT EXISTS floral.identification (
  identification_uuid uuid PRIMARY KEY DEFAULT gen_random_uuid(), plant_uuid uuid NOT NULL REFERENCES floral.plant(plant_uuid),
  taxon_id bigint REFERENCES floral.taxon(taxon_id), action text NOT NULL CHECK (action IN ('Proposed','Confirmed','Unsure','Returned','Reopened')),
  by_user uuid REFERENCES floral.app_user(user_id), at_time timestamptz NOT NULL DEFAULT now(), remark text
);
CREATE TABLE IF NOT EXISTS floral.duplicate_flag (
  duplicate_uuid uuid PRIMARY KEY DEFAULT gen_random_uuid(), plant_a uuid NOT NULL REFERENCES floral.plant(plant_uuid),
  plant_b uuid NOT NULL REFERENCES floral.plant(plant_uuid), flag_type text NOT NULL CHECK (flag_type IN ('Duplicate','Probable duplicate')),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','Same plant','Not duplicate')),
  created_by uuid REFERENCES floral.app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid REFERENCES floral.app_user(user_id), resolved_at timestamptz, resolution_note text,
  CHECK (plant_a <> plant_b)
);
CREATE TABLE IF NOT EXISTS floral.change_log (
  change_id bigserial PRIMARY KEY, table_name text NOT NULL, row_uuid uuid, action text NOT NULL,
  old_data jsonb, new_data jsonb, changed_by uuid REFERENCES floral.app_user(user_id), changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS floral.habitat_type (habitat_id bigserial PRIMARY KEY, name text UNIQUE NOT NULL, is_active boolean NOT NULL DEFAULT true);
INSERT INTO floral.habitat_type(name) VALUES
('Cultivated land'),('Road side'),('Home garden'),('Wasteland'),('Water body edge'),('Scrub'),('Thorn'),('Dry deciduous'),('Moist deciduous'),('Semi-evergreen'),('Evergreen'),('Shola'),('Grassland'),('Riverine') ON CONFLICT DO NOTHING;

