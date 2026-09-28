-- ==============================================================================
-- DATABASE SCHEMA & SEED FOR SHOE FACTORY MSDS QR CODE PWA
-- ==============================================================================
-- Jalankan skrip ini langsung di Supabase SQL Editor (Dashboard > SQL Editor)
-- Skrip ini menyiapkan tabel, RLS, Storage Bucket, serta data awal (seed).
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. DROP TABLES IF EXIST (Untuk inisialisasi ulang yang bersih jika diperlukan)
DROP TABLE IF EXISTS line_chemicals CASCADE;
DROP TABLE IF EXISTS production_lines CASCADE;
DROP TABLE IF EXISTS chemicals CASCADE;

-- 3. CREATE TABLE chemicals
CREATE TABLE chemicals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    category TEXT,
    ghs_symbols JSONB DEFAULT '[]'::jsonb, -- contoh: ["flammable", "health_hazard", "corrosive", "toxic"]
    first_aid JSONB NOT NULL DEFAULT '{
        "inhalation": "Pindahkan korban ke udara segar. Berikan oksigen jika sulit bernapas. Segera cari pertolongan medis.",
        "skin": "Lepas pakaian yang terkontaminasi. Cuci kulit dengan sabun dan air mengalir selama minimal 15 menit.",
        "eyes": "Bilas mata segera dengan air mengalir selama minimal 15 menit, buka kelopak mata. Segera hubungi dokter spesialis mata.",
        "ingestion": "JANGAN memaksakan muntah. Bilas mulut dengan air bersih. Segera bawa ke IGD dengan membawa kemasan/MSDS."
    }'::jsonb,
    ppe_required JSONB DEFAULT '["safety_goggles", "chemical_res_gloves", "respirator_organic_vapor", "protective_apron"]'::jsonb,
    pdf_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. CREATE TABLE production_lines
CREATE TABLE production_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    location TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. CREATE PIVOT TABLE line_chemicals
CREATE TABLE line_chemicals (
    line_id UUID NOT NULL REFERENCES production_lines(id) ON DELETE CASCADE,
    chemical_id UUID NOT NULL REFERENCES chemicals(id) ON DELETE CASCADE,
    PRIMARY KEY (line_id, chemical_id)
);

-- 6. CREATE TABLE users (Katalog Pengguna & Akun Administrator)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT NOT NULL UNIQUE,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. GRANT TABLE PRIVILEGES TO ANON & AUTHENTICATED
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;

-- 8. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE chemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE production_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE line_chemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- 9. RLS POLICIES
-- A. Kebijakan SELECT Publik (Anon)
CREATE POLICY "Public Read Chemicals" ON chemicals
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public Read Production Lines" ON production_lines
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public Read Line Chemicals" ON line_chemicals
    FOR SELECT TO anon, authenticated USING (true);

-- B. Kebijakan RLS Tabel Users (Keamanan Akun)
-- Hanya user authenticated yang dapat membaca tabel users secara langsung.
-- Pengguna anon dilarang melakukan SELECT langsung agar password_hash tidak terekspos ke publik.
CREATE POLICY "Authenticated Read Users" ON users
    FOR SELECT TO authenticated USING (true);

-- C. Kebijakan INSERT / UPDATE / DELETE untuk Demo Admin (Anon & Authenticated)
CREATE POLICY "Demo Anon Full Access Chemicals" ON chemicals
    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Demo Anon Full Access Production Lines" ON production_lines
    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Demo Anon Full Access Line Chemicals" ON line_chemicals
    FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 10. RPC FUNCTION: login_user (Autentikasi Server-Side Aman dengan Bcrypt)
CREATE OR REPLACE FUNCTION public.login_user(
    p_identifier TEXT,
    p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_user RECORD;
    v_clean_id TEXT;
BEGIN
    v_clean_id := LOWER(TRIM(p_identifier));

    SELECT id, username, email, name, role, password_hash
    INTO v_user
    FROM public.users
    WHERE LOWER(username) = v_clean_id
       OR LOWER(email) = v_clean_id
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF extensions.crypt(p_password, v_user.password_hash) = v_user.password_hash THEN
        RETURN jsonb_build_object(
            'id', v_user.id,
            'username', v_user.username,
            'email', v_user.email,
            'name', v_user.name,
            'role', v_user.role
        );
    ELSE
        RETURN NULL;
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.login_user(TEXT, TEXT) TO anon, authenticated;

-- 11. STORAGE BUCKET: msds-files
-- Membuat bucket msds-files jika belum ada
INSERT INTO storage.buckets (id, name, public)
VALUES ('msds-files', 'msds-files', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Policy Storage: Izinkan baca publik
DROP POLICY IF EXISTS "Public Read msds-files" ON storage.objects;
CREATE POLICY "Public Read msds-files" ON storage.objects
    FOR SELECT TO public
    USING (bucket_id = 'msds-files');

-- Policy Storage: Izinkan upload anon untuk demo admin
DROP POLICY IF EXISTS "Demo Anon Upload msds-files" ON storage.objects;
CREATE POLICY "Demo Anon Upload msds-files" ON storage.objects
    FOR INSERT TO anon, authenticated
    WITH CHECK (bucket_id = 'msds-files');

DROP POLICY IF EXISTS "Demo Anon Update msds-files" ON storage.objects;
CREATE POLICY "Demo Anon Update msds-files" ON storage.objects
    FOR UPDATE TO anon, authenticated
    USING (bucket_id = 'msds-files');

-- 9. SEED DATA (Bahan Kimia Pabrik Sepatu)
INSERT INTO chemicals (id, name, code, category, ghs_symbols, first_aid, ppe_required, pdf_url)
VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'PU Primer 800',
    'CHM-PU800',
    'Primer / Pengikat',
    '["flammable", "health_hazard", "irritant"]'::jsonb,
    '{
        "inhalation": "Segera bawa korban ke area terbuka dengan udara bersih. Jika napas tersengal atau henti napas, lakukan bantuan pernapasan buatan oleh tenaga terlatih.",
        "skin": "Segera tanggalkan pakaian tercemar. Basuh permukaan kulit dengan air mengalir dan sabun antiseptik minimal 15 menit. Konsultasikan ke dokter jika ruam timbul.",
        "eyes": "Basuh mata segera menggunakan eyewash station minimal 15-20 menit dengan kelopak mata dibuka lebar. Jangan menggosok mata. Segera rujuk ke spesialis mata.",
        "ingestion": "Jangan induksi muntah karena risiko aspirasi ke paru-paru. Berikan 1-2 gelas air bila korban sadar penuh. Segera hubungi ambulans / IGD pabrik."
    }'::jsonb,
    '["respirator_organic_vapor", "chemical_res_gloves", "safety_goggles", "antistatic_shoes"]'::jsonb,
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf'
),
(
    '22222222-2222-4222-8222-222222222222',
    'Super 88 Adhesive',
    'CHM-AD88',
    'Perekat / Contact Adhesive',
    '["flammable", "toxic", "environmental"]'::jsonb,
    '{
        "inhalation": "Evakuasi ke tempat berhawa segar. Berikan bantuan pernapasan dan posisikan tubuh setengah duduk jika sesak napas. Panggil tim medis darurat pabrik.",
        "skin": "Cuci bersih dengan air hangat dan sabun. Jangan gunakan pelarut organik seperti tiner untuk membersihkan lem di kulit karena dapat memicu penyerapan zat beracun.",
        "eyes": "Cuci mata secara menyeluruh dengan aliran air hangat bersuhu ruangan selama 15 menit. Lepaskan lensa kontak jika mudah dilakukan. Segera cari tindakan medis.",
        "ingestion": "Segera bilas rongga mulut dengan air. Jangan pernah merangsang muntah. Berikan arang aktif jika diinstruksikan oleh pusat kendali racun/dokter."
    }'::jsonb,
    '["chemical_res_gloves", "respirator_organic_vapor", "protective_apron", "safety_goggles"]'::jsonb,
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf'
),
(
    '33333333-3333-4333-8333-333333333333',
    'Desmodur Hardener RFE',
    'CHM-DSH-RFE',
    'Pengeras / Crosslinker',
    '["corrosive", "health_hazard", "flammable", "toxic"]'::jsonb,
    '{
        "inhalation": "Paparan uap isosianat dapat menyebabkan sensitisasi asma. Pindahkan penderita ke udara bebas, jaga kehangatan tubuh dan istirahatkan. Segera hubungi dokter.",
        "skin": "Segera bersihkan dengan polietilen glikol 400 jika ada, lalu cuci secara tuntas dengan sabun dan air mengalir selama 15 menit. Rawat luka bakar kimiawi bila timbul.",
        "eyes": "Bilas terus menerus dengan air mengalir selama minimal 20 menit termasuk di bawah kelopak mata. Penanganan medis darurat oleh dokter mata mutlak diperlukan.",
        "ingestion": "Bilas mulut secara berulang dengan air bersih. Jangan memicu muntah. Berikan putih telur atau susu jika sadar. Bawa segera ke rumah sakit rujukan pabrik."
    }'::jsonb,
    '["respirator_full_face", "butyl_gloves", "chemical_suit", "face_shield"]'::jsonb,
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf'
);

-- 14. SEED PRODUCTION LINES
INSERT INTO production_lines (id, name, slug, location)
VALUES
(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Assembling Line 1',
    'assembling-1',
    'Gedung A - Lantai 2 (Zona Assembling & Soling)'
),
(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'Finishing Line B',
    'finishing-b',
    'Gedung B - Lantai 1 (Zona Final Cleaning & Packing)'
);

-- 15. SEED PIVOT RELATIONS (LINE_CHEMICALS)
-- Assembling Line 1 menggunakan: PU Primer 800, Super 88 Adhesive, Desmodur Hardener RFE
INSERT INTO line_chemicals (line_id, chemical_id)
VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111'),
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222'),
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333');

-- Finishing Line B menggunakan: Super 88 Adhesive & PU Primer 800
INSERT INTO line_chemicals (line_id, chemical_id)
VALUES
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111');

-- 16. SEED USERS (Akun Petugas & Administrator)
-- Kata sandi di-hash menggunakan bcrypt (extensions.gen_salt('bf', 10))
-- Password default awal: admin123!
INSERT INTO public.users (username, email, password_hash, name, role)
VALUES 
(
    'zhafranadmin',
    'zhafran@msdsis.com',
    extensions.crypt('admin123!', extensions.gen_salt('bf', 10)),
    'Zhafran (Admin K3 & Procurement)',
    'admin'
),
(
    'farizaadmin',
    'fariza@msdsis.com',
    extensions.crypt('admin123!', extensions.gen_salt('bf', 10)),
    'Fariza (Admin K3 & Procurement)',
    'admin'
)
ON CONFLICT (username) DO UPDATE 
SET 
    email = EXCLUDED.email,
    password_hash = EXCLUDED.password_hash,
    name = EXCLUDED.name,
    role = EXCLUDED.role;
