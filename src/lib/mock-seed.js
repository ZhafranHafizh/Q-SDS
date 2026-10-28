// Mock Seed Data matching supabase-schema.sql & EHS Compliance Standards

export const INITIAL_SUPPLIERS = [
  {
    id: '44444444-4444-4444-8444-444444444441',
    name: 'PT Dong Jin Indonesia',
    code: 'SUP-DJI',
    contact_info: 'Technical Support: +62 21 8934567 | support@dongjin.co.id',
    created_at: '2026-01-01T08:00:00Z'
  },
  {
    id: '44444444-4444-4444-8444-444444444442',
    name: 'BASF Chemical Indonesia',
    code: 'SUP-BASF',
    contact_info: 'EHS Division Hotline: +62 21 5262481 | ehs.id@basf.com',
    created_at: '2026-01-01T08:00:00Z'
  },
  {
    id: '44444444-4444-4444-8444-444444444443',
    name: 'Henkel Indonesia Adhesives',
    code: 'SUP-HENKEL',
    contact_info: 'Customer Care: +62 21 8983001 | adhesives.id@henkel.com',
    created_at: '2026-01-01T08:00:00Z'
  }
];

export const INITIAL_RAW_SDS = [
  {
    id: 'a1111111-1111-4111-8111-111111111111',
    supplier_id: '44444444-4444-4444-8444-444444444441', // PT Dong Jin Indonesia
    title: 'SDS Asli Vendor - Dow Chemical PU Primer 800',
    description: 'Dokumen lembar keselamatan mentah langsung dari pemasok Dow Chemical Ltd. Mencakup komposisi pelarut murni dan rekomendasi handling pabrik asal.',
    pdf_url: '/sample-msds.pdf',
    created_at: '2026-01-08T08:00:00Z'
  },
  {
    id: 'a2222222-2222-4222-8222-222222222222',
    supplier_id: '44444444-4444-4444-8444-444444444443', // Henkel Indonesia Adhesives
    title: 'SDS Asli Vendor - Bostik Super 88 Technical Safety Data',
    description: 'Dokumen SDS mentah dari Bostik Asia Pacific. Berisi informasi teknis flashpoint, batas ledakan, dan toksikologi pelarut sintetis.',
    pdf_url: '/sample-msds.pdf',
    created_at: '2026-01-09T08:30:00Z'
  }
];

export const INITIAL_SDS_VERSIONS = [
  // Siklus Hidup PU Primer 800 (Draft -> Approved)
  {
    id: 'v1111111-0000-4111-8111-111111111110',
    chemical_id: '11111111-1111-4111-8111-111111111111',
    raw_sds_id: 'a1111111-1111-4111-8111-111111111111',
    version_number: '1.0',
    effective_date: '2026-01-05',
    expiry_date: '2029-01-05',
    status: 'draft',
    pdf_url: '/sample-msds.pdf',
    notes: 'Penerimaan berkas SDS mentah dari Dong Jin Indonesia untuk verifikasi K3.',
    pic: 'Sdr. Budi Santoso (Admin Procurement)',
    created_at: '2026-01-05T08:30:00Z'
  },
  {
    id: 'v1111111-1111-4111-8111-111111111111',
    chemical_id: '11111111-1111-4111-8111-111111111111',
    raw_sds_id: 'a1111111-1111-4111-8111-111111111111',
    version_number: '1.0',
    effective_date: '2026-01-10',
    expiry_date: '2029-01-10',
    status: 'approved',
    pdf_url: '/sample-msds.pdf',
    notes: 'Dokumen keselamatan resmi disetujui untuk lini produksi alas kaki.',
    pic: 'Bpk. Ahmad Fauzi (Spv EHS)',
    created_at: '2026-01-10T14:15:00Z'
  },

  // Siklus Hidup Super 88 Adhesive (Approved)
  {
    id: 'v2222222-2222-4222-8222-222222222222',
    chemical_id: '22222222-2222-4222-8222-222222222222',
    raw_sds_id: null,
    version_number: '1.0',
    effective_date: '2026-01-10',
    expiry_date: '2029-01-10',
    status: 'approved',
    pdf_url: '/sample-msds.pdf',
    notes: 'Dokumen resmi disetujui untuk perakitan upper dan bottom sepatu.',
    pic: 'Bpk. Ahmad Fauzi (Spv EHS)',
    created_at: '2026-01-10T08:30:00Z'
  },

  // Siklus Hidup Desmodur RFE Hardener (Draft -> Approved -> Prohibited)
  {
    id: 'v3333333-0000-4333-8333-333333333330',
    chemical_id: '33333333-3333-4333-8333-333333333333',
    raw_sds_id: null,
    version_number: '1.0',
    effective_date: '2026-01-05',
    expiry_date: '2029-01-05',
    status: 'draft',
    pdf_url: '/sample-msds.pdf',
    notes: 'Penerimaan dokumen SDS awal dari pemasok Covestro.',
    pic: 'Sdr. Budi Santoso (Admin Procurement)',
    created_at: '2026-01-05T09:00:00Z'
  },
  {
    id: 'v3333333-1111-4333-8333-333333333331',
    chemical_id: '33333333-3333-4333-8333-333333333333',
    raw_sds_id: null,
    version_number: '1.0',
    effective_date: '2026-01-10',
    expiry_date: '2029-01-10',
    status: 'approved',
    pdf_url: '/sample-msds.pdf',
    notes: 'Disetujui untuk campuran perekat crosslinker.',
    pic: 'Bpk. Ahmad Fauzi (Spv EHS)',
    created_at: '2026-01-10T11:00:00Z'
  },
  {
    id: 'v3333333-3333-4333-8333-333333333333',
    chemical_id: '33333333-3333-4333-8333-333333333333',
    raw_sds_id: null,
    version_number: '1.1',
    effective_date: '2026-09-15',
    expiry_date: '2029-09-15',
    status: 'prohibited',
    pdf_url: '/sample-msds.pdf',
    notes: 'Instruksi Darurat: Bahan dilarang digunakan di seluruh lantai pabrik karena hasil uji emisi isosianat melebihi batas aman.',
    pic: 'Ibu Rina Melati (Head of Safety & Environment)',
    created_at: '2026-09-15T15:45:00Z'
  }
];

export const INITIAL_CHEMICALS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'PU Primer 800',
    code: 'CHM-PU800',
    category: 'Primer / Pengikat',
    cas_number: '78-93-3',
    composition: [
      { component_name: 'Methyl Ethyl Ketone (MEK / Butanone)', cas_number: '78-93-3', percentage: '65 - 75%' },
      { component_name: 'Polyurethane Resin Prepolymer', cas_number: '9009-54-5', percentage: '15 - 25%' },
      { component_name: 'Ethyl Acetate', cas_number: '141-78-6', percentage: '5 - 10%' }
    ],
    supplier_id: '44444444-4444-4444-8444-444444444441',
    suppliers: {
      id: '44444444-4444-4444-8444-444444444441',
      name: 'PT Dong Jin Indonesia',
      code: 'SUP-DJI'
    },
    sds_versions: [
      {
        id: 'v1111111-1111-4111-8111-111111111111',
        chemical_id: '11111111-1111-4111-8111-111111111111',
        version_number: '1.0',
        effective_date: '2026-01-10',
        expiry_date: '2029-01-10',
        status: 'approved',
        pdf_url: '/sample-msds.pdf',
        notes: 'Initial Release - Disetujui Tim EHS Pabrik'
      }
    ],
    raw_sds_id: 'a1111111-1111-4111-8111-111111111111',
    ghs_symbols: ['flammable', 'health_hazard', 'irritant'],
    first_aid: {
      inhalation: 'Segera bawa korban ke area terbuka dengan udara bersih. Jika napas tersengal atau henti napas, lakukan bantuan pernapasan buatan oleh tenaga terlatih.',
      skin: 'Segera tanggalkan pakaian tercemar. Basuh permukaan kulit dengan air mengalir dan sabun antiseptik minimal 15 menit. Konsultasikan ke dokter jika ruam timbul.',
      eyes: 'Basuh mata segera menggunakan eyewash station minimal 15-20 menit dengan kelopak mata dibuka lebar. Jangan menggosok mata. Segera rujuk ke spesialis mata.',
      ingestion: 'Jangan induksi muntah karena risiko aspirasi ke paru-paru. Berikan 1-2 gelas air bila korban sadar penuh. Segera hubungi ambulans / IGD pabrik.'
    },
    ppe_required: ['respirator_organic_vapor', 'chemical_res_gloves', 'safety_goggles', 'antistatic_shoes'],
    pdf_url: '/sample-msds.pdf',
    created_at: '2026-01-10T08:00:00Z'
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Super 88 Adhesive',
    code: 'CHM-AD88',
    category: 'Perekat / Contact Adhesive',
    cas_number: '110-54-3',
    composition: [
      { component_name: 'n-Hexane', cas_number: '110-54-3', percentage: '40 - 50%' },
      { component_name: 'Polychloroprene (Neoprene Rubber)', cas_number: '9010-98-4', percentage: '20 - 30%' },
      { component_name: 'Toluene', cas_number: '108-88-3', percentage: '15 - 20%' },
      { component_name: 'Acetone', cas_number: '67-64-1', percentage: '5 - 10%' }
    ],
    supplier_id: '44444444-4444-4444-8444-444444444443',
    suppliers: {
      id: '44444444-4444-4444-8444-444444444443',
      name: 'Henkel Indonesia Adhesives',
      code: 'SUP-HENKEL'
    },
    sds_versions: [
      {
        id: 'v2222222-2222-4222-8222-222222222222',
        chemical_id: '22222222-2222-4222-8222-222222222222',
        version_number: '1.0',
        effective_date: '2026-01-10',
        expiry_date: '2029-01-10',
        status: 'approved',
        pdf_url: '/sample-msds.pdf',
        notes: 'Initial Release - Disetujui Tim EHS Pabrik'
      }
    ],
    ghs_symbols: ['flammable', 'toxic', 'environmental'],
    first_aid: {
      inhalation: 'Evakuasi ke tempat berhawa segar. Berikan bantuan pernapasan dan posisikan tubuh setengah duduk jika sesak napas. Panggil tim medis darurat pabrik.',
      skin: 'Cuci bersih dengan air hangat dan sabun. Jangan gunakan pelarut organik seperti tiner untuk membersihkan lem di kulit karena dapat memicu penyerapan zat beracun.',
      eyes: 'Cuci mata secara menyeluruh dengan aliran air hangat bersuhu ruangan selama 15 menit. Lepaskan lensa kontak jika mudah dilakukan. Segera cari tindakan medis.',
      ingestion: 'Segera bilas rongga mulut dengan air. Jangan pernah merangsang muntah. Berikan arang aktif jika diinstruksikan oleh pusat kendali racun/dokter.'
    },
    ppe_required: ['chemical_res_gloves', 'respirator_organic_vapor', 'protective_apron', 'safety_goggles'],
    pdf_url: '/sample-msds.pdf',
    created_at: '2026-01-10T08:30:00Z'
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Desmodur Hardener RFE',
    code: 'CHM-DSH-RFE',
    category: 'Pengeras / Crosslinker',
    cas_number: '9016-87-9',
    composition: [
      { component_name: 'Polymethylene Polyphenyl Isocyanate (PAPI)', cas_number: '9016-87-9', percentage: '60 - 70%' },
      { component_name: "4,4'-Diphenylmethane Diisocyanate (MDI)", cas_number: '101-68-8', percentage: '25 - 35%' },
      { component_name: 'Ethyl Acetate', cas_number: '141-78-6', percentage: '< 5%' }
    ],
    supplier_id: '44444444-4444-4444-8444-444444444442',
    suppliers: {
      id: '44444444-4444-4444-8444-444444444442',
      name: 'BASF Chemical Indonesia',
      code: 'SUP-BASF'
    },
    sds_versions: [
      {
        id: 'v3333333-3333-4333-8333-333333333333',
        chemical_id: '33333333-3333-4333-8333-333333333333',
        version_number: '1.0',
        effective_date: '2026-01-10',
        expiry_date: '2029-01-10',
        status: 'approved',
        pdf_url: '/sample-msds.pdf',
        notes: 'Initial Release - Disetujui Tim EHS Pabrik'
      }
    ],
    ghs_symbols: ['corrosive', 'health_hazard', 'flammable', 'toxic'],
    first_aid: {
      inhalation: 'Paparan uap isosianat dapat menyebabkan sensitisasi asma. Pindahkan penderita ke udara bebas, jaga kehangatan tubuh dan istirahatkan. Segera hubungi dokter.',
      skin: 'Segera bersihkan dengan polietilen glikol 400 jika ada, lalu cuci secara tuntas dengan sabun dan air mengalir selama 15 menit. Rawat luka bakar kimiawi bila timbul.',
      eyes: 'Bilas terus menerus dengan air mengalir selama minimal 20 menit termasuk di bawah kelopak mata. Penanganan medis darurat oleh dokter mata mutlak diperlukan.',
      ingestion: 'Bilas mulut secara berulang dengan air bersih. Jangan memicu muntah. Berikan putih telur atau susu jika sadar. Bawa segera ke rumah sakit rujukan pabrik.'
    },
    ppe_required: ['respirator_full_face', 'butyl_gloves', 'chemical_suit', 'face_shield'],
    pdf_url: '/sample-msds.pdf',
    created_at: '2026-01-10T09:00:00Z'
  }
];

export const INITIAL_PRODUCTION_LINES = [
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Assembling Line 1',
    slug: 'assembling-1',
    location: 'Gedung A - Lantai 2 (Zona Assembling & Soling)',
    created_at: '2026-01-10T07:00:00Z',
    updated_at: '2026-01-10T07:00:00Z',
    chemical_ids: [
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333'
    ]
  },
  {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    name: 'Finishing Line B',
    slug: 'finishing-b',
    location: 'Gedung B - Lantai 1 (Zona Final Cleaning & Packing)',
    created_at: '2026-01-10T07:15:00Z',
    updated_at: '2026-01-10T07:15:00Z',
    chemical_ids: [
      '22222222-2222-4222-8222-222222222222',
      '11111111-1111-4111-8111-111111111111'
    ]
  }
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-raw-1',
    type: 'raw_sds_added',
    title: 'Dokumen SDS Raw Baru',
    message: 'Dokumen SDS raw "SDS Asli Vendor - Dow Chemical PU Primer 800" dari vendor Dow Chemical telah ditambahkan ke sistem.',
    entity_type: 'raw_sds',
    entity_id: 'a1111111-1111-4111-8111-111111111111',
    metadata: {
      id: 'a1111111-1111-4111-8111-111111111111',
      title: 'SDS Asli Vendor - Dow Chemical PU Primer 800',
      supplier_name: 'Dow Chemical',
      pdf_url: '/sample-msds.pdf'
    },
    created_at: '2026-01-10T09:30:00Z'
  },
  {
    id: 'notif-chem-3',
    type: 'chemical_added',
    title: 'Bahan Kimia Baru Ditambahkan',
    message: 'Bahan kimia Desmodur Hardener RFE (CHM-DSH-RFE) telah ditambahkan ke katalog MSDS.',
    entity_type: 'chemical',
    entity_id: '33333333-3333-4333-8333-333333333333',
    metadata: {
      name: 'Desmodur Hardener RFE',
      code: 'CHM-DSH-RFE',
      category: 'Pengeras / Crosslinker',
      pdf_url: '/sample-msds.pdf'
    },
    created_at: '2026-01-10T09:00:00Z'
  },
  {
    id: 'notif-line-upd-1',
    type: 'line_chemical_changed',
    title: 'Pembaruan Bahan di Lini Produksi',
    message: 'Bahan kimia Super 88 Adhesive dialokasikan ke Assembling Line 1.',
    entity_type: 'production_line',
    entity_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    metadata: {
      line_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      line_name: 'Assembling Line 1',
      line_slug: 'assembling-1',
      chemical_name: 'Super 88 Adhesive'
    },
    created_at: '2026-01-10T08:45:00Z'
  },
  {
    id: 'notif-chem-2',
    type: 'chemical_added',
    title: 'Bahan Kimia Baru Ditambahkan',
    message: 'Bahan kimia Super 88 Adhesive (CHM-AD88) telah ditambahkan ke katalog MSDS.',
    entity_type: 'chemical',
    entity_id: '22222222-2222-4222-8222-222222222222',
    metadata: {
      name: 'Super 88 Adhesive',
      code: 'CHM-AD88',
      category: 'Perekat / Contact Adhesive',
      pdf_url: '/sample-msds.pdf'
    },
    created_at: '2026-01-10T08:30:00Z'
  },
  {
    id: 'notif-line-2',
    type: 'line_added',
    title: 'Lini Produksi Baru Didaftarkan',
    message: 'Lini produksi Finishing Line B (Gedung B - Lantai 1) telah ditambahkan ke sistem.',
    entity_type: 'production_line',
    entity_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    metadata: {
      name: 'Finishing Line B',
      slug: 'finishing-b',
      location: 'Gedung B - Lantai 1 (Zona Final Cleaning & Packing)'
    },
    created_at: '2026-01-10T07:15:00Z'
  },
  {
    id: 'notif-line-1',
    type: 'line_added',
    title: 'Lini Produksi Baru Didaftarkan',
    message: 'Lini produksi Assembling Line 1 (Gedung A - Lantai 2) telah ditambahkan ke sistem.',
    entity_type: 'production_line',
    entity_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    metadata: {
      name: 'Assembling Line 1',
      slug: 'assembling-1',
      location: 'Gedung A - Lantai 2 (Zona Assembling & Soling)'
    },
    created_at: '2026-01-10T07:00:00Z'
  }
];

export const INITIAL_USERS = [
  {
    id: '3349e239-cfeb-4366-ac8c-ccf4e6d9e36c',
    username: 'zhafranadmin',
    email: 'zhafran@msdsis.com',
    name: 'Zhafran (Admin K3 & Procurement)',
    role: 'admin',
    is_active: true,
    created_at: '2026-09-28T15:39:29.019Z'
  },
  {
    id: '52febdd7-74cb-432f-a0a4-142de42aa14d',
    username: 'farizaadmin',
    email: 'fariza@msdsis.com',
    name: 'Fariza (Admin K3 & Procurement)',
    role: 'admin',
    is_active: true,
    created_at: '2026-09-28T15:39:29.019Z'
  }
];
