-- ==============================================================================
-- DATABASE SCHEMA & SEED FOR SHOE FACTORY Q-SDS (EHS COMPLIANCE SYSTEM)
-- ==============================================================================
-- Jalankan skrip ini langsung di Supabase SQL Editor (Dashboard > SQL Editor)
-- Skrip ini menyiapkan tabel, relasi, indeks, RLS, Storage Bucket, serta data awal (seed).
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. DROP TABLES IF EXIST (Untuk inisialisasi ulang yang bersih jika diperlukan)
DROP TABLE IF EXISTS sds_versions CASCADE;
DROP TABLE IF EXISTS line_chemicals CASCADE;
DROP TABLE IF EXISTS chemicals CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;
DROP TABLE IF EXISTS raw_sds CASCADE;
DROP TABLE IF EXISTS production_lines CASCADE;

-- 3. CREATE TABLE suppliers (Master Vendor/Pemasok Bahan Kimia)
CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT UNIQUE,
    contact_info TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. CREATE TABLE raw_sds (Arsip Berkas SDS Mentah)
CREATE TABLE raw_sds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    pdf_url TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 5. CREATE TABLE chemicals (Master Entitas Bahan Kimia)
CREATE TABLE chemicals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    category TEXT,
    cas_number TEXT,
    composition JSONB DEFAULT '[]'::jsonb, -- Array komponen: [{"component_name": "...", "cas_number": "...", "percentage": "..."}]
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    raw_sds_id UUID REFERENCES raw_sds(id) ON DELETE SET NULL,
    ghs_symbols JSONB DEFAULT '[]'::jsonb, -- contoh: ["GHS02", "GHS07", "GHS08"]
    first_aid JSONB NOT NULL DEFAULT '{
        "inhalation": "Pindahkan korban ke udara segar. Berikan oksigen jika sulit bernapas. Segera cari pertolongan medis.",
        "skin": "Lepas pakaian yang terkontaminasi. Cuci kulit dengan sabun dan air mengalir selama minimal 15 menit.",
        "eyes": "Bilas mata segera dengan air mengalir selama minimal 15 menit, buka kelopak mata. Segera hubungi dokter spesialis mata.",
        "ingestion": "JANGAN memaksakan muntah. Bilas mulut dengan air bersih. Segera bawa ke IGD dengan membawa kemasan/MSDS."
    }'::jsonb,
    ppe_required JSONB DEFAULT '["safety_goggles", "chemical_res_gloves", "respirator_organic_vapor", "protective_apron"]'::jsonb,
    pdf_url TEXT, -- Fallback untuk kompatibilitas mundur
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE
);

-- 6. CREATE TABLE sds_versions (Riwayat Revisi, Siklus Hidup & Audit Trail SDS)
CREATE TABLE sds_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chemical_id UUID NOT NULL REFERENCES chemicals(id) ON DELETE CASCADE,
    raw_sds_id UUID REFERENCES raw_sds(id) ON DELETE SET NULL,
    version_number TEXT NOT NULL,
    effective_date DATE,
    expiry_date DATE,
    status TEXT NOT NULL CHECK (status IN ('draft', 'approved', 'prohibited', 'archived')),
    pdf_url TEXT,
    notes TEXT,
    pic TEXT DEFAULT 'Tim EHS PT Adis',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. CREATE TABLE production_lines (Master Lini Kerja Lantai Pabrik)
CREATE TABLE production_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    location TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. CREATE PIVOT TABLE line_chemicals (Relasi Many-to-Many Lini & Bahan Kimia)
CREATE TABLE line_chemicals (
    line_id UUID NOT NULL REFERENCES production_lines(id) ON DELETE CASCADE,
    chemical_id UUID NOT NULL REFERENCES chemicals(id) ON DELETE CASCADE,
    PRIMARY KEY (line_id, chemical_id)
);

-- 9. CREATE TABLE users (Katalog Pengguna & Akun Administrator)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT NOT NULL UNIQUE,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
);

-- 10. INDEXES UNTUK INTEGRITAS DAN PERFORMA TINGGI
CREATE INDEX IF NOT EXISTS idx_chemicals_supplier_id ON public.chemicals(supplier_id);
CREATE INDEX IF NOT EXISTS idx_chemicals_raw_sds_id ON public.chemicals(raw_sds_id);
CREATE INDEX IF NOT EXISTS idx_raw_sds_supplier_id ON public.raw_sds(supplier_id);
CREATE INDEX IF NOT EXISTS idx_sds_versions_chemical_id ON public.sds_versions(chemical_id);
CREATE INDEX IF NOT EXISTS idx_sds_versions_raw_sds_id ON public.sds_versions(raw_sds_id);
CREATE INDEX IF NOT EXISTS idx_sds_versions_status ON public.sds_versions(status);
CREATE INDEX IF NOT EXISTS idx_sds_versions_expiry_date ON public.sds_versions(expiry_date);
CREATE INDEX IF NOT EXISTS idx_line_chemicals_chemical_id ON public.line_chemicals(chemical_id);

-- 11. GRANT TABLE PRIVILEGES TO ANON & AUTHENTICATED
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;

-- 12. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE chemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE sds_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE production_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE line_chemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- 13. RLS POLICIES
-- A. Kebijakan SELECT Publik (Anon & Authenticated)
CREATE POLICY "Public Read Suppliers" ON suppliers
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public Read Chemicals" ON chemicals
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public Read SDS Versions" ON sds_versions
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public Read Production Lines" ON production_lines
    FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public Read Line Chemicals" ON line_chemicals
    FOR SELECT TO anon, authenticated USING (true);

-- B. Kebijakan RLS Tabel Users (Keamanan Akun)
CREATE POLICY "Authenticated Read Users" ON users
    FOR SELECT TO authenticated USING (true);

-- C. Kebijakan INSERT / UPDATE / DELETE untuk Administrator (Hanya Authenticated)
CREATE POLICY "Authenticated Manage Suppliers" ON suppliers
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated Manage Chemicals" ON chemicals
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated Manage SDS Versions" ON sds_versions
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated Manage Production Lines" ON production_lines
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated Manage Line Chemicals" ON line_chemicals
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 14. RPC FUNCTIONS: Users Management & Authentication (Bcrypt Server-Side)

-- A. login_user (Autentikasi dengan verifikasi status is_active dan deleted_at)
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

    SELECT id, username, email, name, role, is_active, password_hash
    INTO v_user
    FROM public.users
    WHERE (LOWER(username) = v_clean_id OR LOWER(email) = v_clean_id)
      AND deleted_at IS NULL
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    -- Cek password dengan bcrypt
    IF extensions.crypt(p_password, v_user.password_hash) = v_user.password_hash THEN
        -- Cek status aktif
        IF v_user.is_active = false THEN
            RETURN jsonb_build_object(
                'error_type', 'account_inactive',
                'error', 'Akun Anda dinonaktifkan oleh Administrator. Silakan hubungi koordinator K3.'
            );
        END IF;

        RETURN jsonb_build_object(
            'id', v_user.id,
            'username', v_user.username,
            'email', v_user.email,
            'name', v_user.name,
            'role', v_user.role,
            'is_active', v_user.is_active
        );
    ELSE
        RETURN NULL;
    END IF;
END;
$$;

-- B. get_all_users (Ambil daftar pengguna aktif tanpa membuka password_hash)
CREATE OR REPLACE FUNCTION public.get_all_users()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', u.id,
            'username', u.username,
            'email', u.email,
            'name', u.name,
            'role', u.role,
            'is_active', COALESCE(u.is_active, true),
            'created_at', u.created_at,
            'updated_at', u.updated_at
        ) ORDER BY u.created_at ASC
    ), '[]'::jsonb)
    INTO v_result
    FROM public.users u
    WHERE u.deleted_at IS NULL;

    RETURN v_result;
END;
$$;

-- C. create_admin_user (Tambah akun admin baru dengan password bcrypt dan sinkronisasi auth.users)
CREATE OR REPLACE FUNCTION public.create_admin_user(
    p_username TEXT,
    p_name TEXT,
    p_email TEXT,
    p_password TEXT,
    p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_clean_user TEXT;
    v_clean_name TEXT;
    v_clean_email TEXT;
    v_auth_email TEXT;
    v_new_id UUID;
BEGIN
    v_clean_user := LOWER(TRIM(p_username));
    v_clean_name := TRIM(p_name);
    v_clean_email := NULLIF(LOWER(TRIM(p_email)), '');

    IF v_clean_user IS NULL OR length(v_clean_user) < 3 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Username minimal 3 karakter tanpa spasi.');
    END IF;

    IF v_clean_name IS NULL OR length(v_clean_name) < 2 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Nama lengkap pengguna wajib diisi.');
    END IF;

    IF p_password IS NULL OR length(p_password) < 6 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Kata sandi minimal 6 karakter.');
    END IF;

    -- Periksa duplikasi username
    IF EXISTS (SELECT 1 FROM public.users WHERE LOWER(username) = v_clean_user AND deleted_at IS NULL) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Username "' || v_clean_user || '" sudah terdaftar.');
    END IF;

    -- Periksa duplikasi email jika diisi
    IF v_clean_email IS NOT NULL AND EXISTS (SELECT 1 FROM public.users WHERE LOWER(email) = v_clean_email AND deleted_at IS NULL) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Email "' || v_clean_email || '" sudah terdaftar.');
    END IF;

    -- Tentukan email untuk Supabase Auth (jika email tidak diisi, buat email internal)
    v_auth_email := COALESCE(v_clean_email, v_clean_user || '@internal.q-sds.local');

    -- 1. Insert ke public.users
    INSERT INTO public.users (
        username,
        name,
        email,
        password_hash,
        role,
        is_active
    ) VALUES (
        v_clean_user,
        v_clean_name,
        v_clean_email,
        extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
        'admin',
        COALESCE(p_is_active, true)
    )
    RETURNING id INTO v_new_id;

    -- 2. Sinkronisasi otomatis ke auth.users
    -- Catatan: confirmed_at bertipe GENERATED ALWAYS AS (LEAST(email_confirmed_at, phone_confirmed_at))
    -- sehingga tidak boleh di-insert langsung dengan nilai eksplisit.
    INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        confirmation_token,
        recovery_token,
        email_change_token_new,
        email_change,
        raw_app_meta_data,
        raw_user_meta_data,
        is_super_admin,
        created_at,
        updated_at
    ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        v_new_id,
        'authenticated',
        'authenticated',
        v_auth_email,
        extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
        timezone('utc'::text, now()),
        '',
        '',
        '',
        '',
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('role', 'admin', 'username', v_clean_user, 'full_name', v_clean_name),
        false,
        timezone('utc'::text, now()),
        timezone('utc'::text, now())
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        encrypted_password = EXCLUDED.encrypted_password,
        raw_user_meta_data = EXCLUDED.raw_user_meta_data,
        updated_at = EXCLUDED.updated_at;

    -- 3. Sinkronisasi ke auth.identities
    INSERT INTO auth.identities (
        id,
        provider_id,
        user_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
    ) VALUES (
        v_new_id,
        v_new_id::text,
        v_new_id,
        jsonb_build_object('sub', v_new_id::text, 'email', v_auth_email, 'email_verified', true),
        'email',
        timezone('utc'::text, now()),
        timezone('utc'::text, now()),
        timezone('utc'::text, now())
    )
    ON CONFLICT (provider_id, provider) DO UPDATE SET
        identity_data = EXCLUDED.identity_data,
        updated_at = EXCLUDED.updated_at;

    RETURN jsonb_build_object(
        'success', true,
        'user', jsonb_build_object(
            'id', v_new_id,
            'username', v_clean_user,
            'name', v_clean_name,
            'email', v_clean_email,
            'role', 'admin',
            'is_active', COALESCE(p_is_active, true)
        )
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- D. update_admin_user (Perbarui nama, email, dan status aktif akun)
CREATE OR REPLACE FUNCTION public.update_admin_user(
    p_user_id UUID,
    p_name TEXT,
    p_email TEXT,
    p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_clean_name TEXT;
    v_clean_email TEXT;
BEGIN
    v_clean_name := TRIM(p_name);
    v_clean_email := NULLIF(LOWER(TRIM(p_email)), '');

    IF v_clean_name IS NULL OR length(v_clean_name) < 2 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Nama lengkap wajib diisi.');
    END IF;

    -- Cek duplikasi email ke user lain
    IF v_clean_email IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.users 
        WHERE LOWER(email) = v_clean_email AND id <> p_user_id AND deleted_at IS NULL
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Email sudah digunakan oleh akun lain.');
    END IF;

    UPDATE public.users
    SET 
        name = v_clean_name,
        email = v_clean_email,
        is_active = COALESCE(p_is_active, is_active),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_user_id AND deleted_at IS NULL;

    RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- E. reset_admin_password (Reset kata sandi pengguna dengan sinkronisasi ke auth.users)
CREATE OR REPLACE FUNCTION public.reset_admin_password(
    p_user_id UUID,
    p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
    IF p_new_password IS NULL OR length(p_new_password) < 6 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Kata sandi baru minimal 6 karakter.');
    END IF;

    UPDATE public.users
    SET 
        password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_user_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Akun pengguna tidak ditemukan.');
    END IF;

    -- Sinkronkan juga password baru ke auth.users jika akun ada di auth.users
    UPDATE auth.users
    SET 
        encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_user_id;

    RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- F. delete_admin_user (Hapus akun dengan proteksi anti self-delete dan minimal 1 akun tersisa)
CREATE OR REPLACE FUNCTION public.delete_admin_user(
    p_user_id UUID,
    p_current_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_total_users INT;
BEGIN
    IF p_user_id = p_current_user_id THEN
        RETURN jsonb_build_object('success', false, 'error', 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.');
    END IF;

    SELECT COUNT(*) INTO v_total_users FROM public.users WHERE deleted_at IS NULL;
    IF v_total_users <= 1 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Tidak dapat menghapus akun. Minimal harus tersisa 1 akun administrator dalam sistem.');
    END IF;

    UPDATE public.users 
    SET 
        deleted_at = timezone('utc'::text, now()),
        is_active = false
    WHERE id = p_user_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Akun tidak ditemukan atau sudah dihapus.');
    END IF;

    RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Helper untuk login via username (resolusi ke email)
CREATE OR REPLACE FUNCTION public.get_login_email(p_identifier TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_clean TEXT := LOWER(TRIM(p_identifier));
    v_email TEXT;
BEGIN
    SELECT COALESCE(email, username || '@internal.q-sds.local') INTO v_email
    FROM public.users
    WHERE (LOWER(username) = v_clean OR LOWER(email) = v_clean)
      AND is_active = true
      AND deleted_at IS NULL
    LIMIT 1;
    RETURN v_email;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_login_email(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_user(TEXT, TEXT) TO anon, authenticated;

-- Hak akses fungsi administrasi khusus role authenticated
GRANT EXECUTE ON FUNCTION public.get_all_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_admin_user(TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_admin_user(UUID, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reset_admin_password(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_admin_user(UUID, UUID) TO authenticated;

-- 15. STORAGE BUCKET: msds-files
INSERT INTO storage.buckets (id, name, public)
VALUES ('msds-files', 'msds-files', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Read msds-files" ON storage.objects;
CREATE POLICY "Public Read msds-files" ON storage.objects
    FOR SELECT TO public
    USING (bucket_id = 'msds-files');

DROP POLICY IF EXISTS "Demo Anon Upload msds-files" ON storage.objects;
CREATE POLICY "Demo Anon Upload msds-files" ON storage.objects
    FOR INSERT TO anon, authenticated
    WITH CHECK (bucket_id = 'msds-files');

DROP POLICY IF EXISTS "Demo Anon Update msds-files" ON storage.objects;
CREATE POLICY "Demo Anon Update msds-files" ON storage.objects
    FOR UPDATE TO anon, authenticated
    USING (bucket_id = 'msds-files');

-- 16. SEED DATA SUPPLIERS
INSERT INTO suppliers (id, name, code, contact_info)
VALUES
(
    '44444444-4444-4444-8444-444444444441',
    'PT Dong Jin Indonesia',
    'SUP-DJI',
    'Technical Support: +62 21 8934567 | support@dongjin.co.id'
),
(
    '44444444-4444-4444-8444-444444444442',
    'BASF Chemical Indonesia',
    'SUP-BASF',
    'EHS Division Hotline: +62 21 5262481 | ehs.id@basf.com'
),
(
    '44444444-4444-4444-8444-444444444443',
    'Henkel Indonesia Adhesives',
    'SUP-HENKEL',
    'Customer Care: +62 21 8983001 | adhesives.id@henkel.com'
)
ON CONFLICT (id) DO NOTHING;

-- 17. SEED DATA CHEMICALS
INSERT INTO chemicals (id, name, code, category, cas_number, supplier_id, ghs_symbols, first_aid, ppe_required, pdf_url)
VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'PU Primer 800',
    'CHM-PU800',
    'Primer / Pengikat',
    '78-93-3',
    '44444444-4444-4444-8444-444444444441',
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
    '110-54-3',
    '44444444-4444-4444-8444-444444444443',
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
    '9016-87-9',
    '44444444-4444-4444-8444-444444444442',
    '["corrosive", "health_hazard", "flammable", "toxic"]'::jsonb,
    '{
        "inhalation": "Paparan uap isosianat dapat menyebabkan sensitisasi asma. Pindahkan penderita ke udara bebas, jaga kehangatan tubuh dan istirahatkan. Segera hubungi dokter.",
        "skin": "Segera bersihkan dengan polietilen glikol 400 jika ada, lalu cuci secara tuntas dengan sabun dan air mengalir selama 15 menit. Rawat luka bakar kimiawi bila timbul.",
        "eyes": "Bilas terus menerus dengan air mengalir selama minimal 20 menit termasuk di bawah kelopak mata. Penanganan medis darurat oleh dokter mata mutlak diperlukan.",
        "ingestion": "Bilas mulut secara berulang dengan air bersih. Jangan memicu muntah. Berikan putih telur atau susu jika sadar. Bawa segera ke rumah sakit rujukan pabrik."
    }'::jsonb,
    '["respirator_full_face", "butyl_gloves", "chemical_suit", "face_shield"]'::jsonb,
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf'
)
ON CONFLICT (id) DO NOTHING;

-- 18. SEED DATA SDS VERSIONS
INSERT INTO sds_versions (chemical_id, version_number, effective_date, expiry_date, status, pdf_url, notes)
VALUES
(
    '11111111-1111-4111-8111-111111111111',
    '1.0',
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '3 years',
    'approved',
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf',
    'Initial Release - Disetujui Tim EHS'
),
(
    '22222222-2222-4222-8222-222222222222',
    '1.0',
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '3 years',
    'approved',
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf',
    'Initial Release - Disetujui Tim EHS'
),
(
    '33333333-3333-4333-8333-333333333333',
    '1.0',
    CURRENT_DATE,
    CURRENT_DATE + INTERVAL '3 years',
    'approved',
    'https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf',
    'Initial Release - Disetujui Tim EHS'
);

-- 19. SEED PRODUCTION LINES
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
)
ON CONFLICT (id) DO NOTHING;

-- 20. SEED PIVOT RELATIONS (LINE_CHEMICALS)
INSERT INTO line_chemicals (line_id, chemical_id)
VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111'),
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222'),
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111')
ON CONFLICT (line_id, chemical_id) DO NOTHING;

-- 21. SEED USERS (Akun Petugas & Administrator)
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

-- ==============================================================================
-- 22. SNIPPET MIGRASI DATA OTOMATIS & KOMPATIBILITAS MUNDUR
-- ==============================================================================
-- Jalankan blok query berikut bila menerapkan skema ini ke database yang sudah
-- memiliki data tabel chemicals sebelumnya agar otomatis memiliki versi 1.0:
--
-- INSERT INTO public.sds_versions (
--     chemical_id,
--     raw_sds_id,
--     version_number,
--     effective_date,
--     expiry_date,
--     status,
--     pdf_url,
--     notes
-- )
-- SELECT
--     c.id,
--     c.raw_sds_id,
--     '1.0',
--     COALESCE(c.created_at::date, CURRENT_DATE),
--     COALESCE(c.created_at::date, CURRENT_DATE) + INTERVAL '3 years',
--     'approved',
--     c.pdf_url,
--     'Migrasi otomatis versi 1.0 (Initial Release)'
-- FROM public.chemicals c
-- WHERE NOT EXISTS (
--     SELECT 1 FROM public.sds_versions v WHERE v.chemical_id = c.id
-- );
