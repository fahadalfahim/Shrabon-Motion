-- ==============================================================================
-- Ventures Travel — Initial Production Seed (Roles, Permissions, Fleet, CMS)
-- Idempotent seed script. Does NOT create dummy customer credentials.
-- Admin account is created separately via scripts/db-seed.ts using ADMIN_BOOTSTRAP_*
-- ==============================================================================

-- 1. Staff Roles
INSERT INTO staff_roles (slug, name, description, is_system) VALUES
  ('super_admin', 'Super Admin', 'Full control over Ventures Travel platform, security, staff, and finances', true),
  ('operations_manager', 'Operations Manager', 'Manage fleet, availability, bookings, maintenance, and customer records', true),
  ('fleet_coordinator', 'Fleet Coordinator', 'Manage vehicle readiness, availability calendar, and inspections', true),
  ('accountant', 'Accountant', 'Record payments, manage refunds, track expenses, and export financial reports', true),
  ('viewer', 'Read-Only Auditor', 'View dashboards, bookings, and reports without mutation rights', true)
ON CONFLICT (slug) DO NOTHING;

-- 2. Role Permissions
WITH role_perms(role_slug, perm) AS (
  VALUES
    ('super_admin', 'vehicles.read'), ('super_admin', 'vehicles.write'),
    ('super_admin', 'availability.manage'), ('super_admin', 'bookings.read'),
    ('super_admin', 'bookings.approve'), ('super_admin', 'bookings.manage'),
    ('super_admin', 'customers.read'), ('super_admin', 'customers.write'),
    ('super_admin', 'payments.read'), ('super_admin', 'payments.write'),
    ('super_admin', 'expenses.write'), ('super_admin', 'maintenance.write'),
    ('super_admin', 'reports.read'), ('super_admin', 'cms.write'),
    ('super_admin', 'settings.write'), ('super_admin', 'staff.manage'),
    ('super_admin', 'notifications.manage'), ('super_admin', 'audit.read'),

    ('operations_manager', 'vehicles.read'), ('operations_manager', 'vehicles.write'),
    ('operations_manager', 'availability.manage'), ('operations_manager', 'bookings.read'),
    ('operations_manager', 'bookings.approve'), ('operations_manager', 'bookings.manage'),
    ('operations_manager', 'customers.read'), ('operations_manager', 'customers.write'),
    ('operations_manager', 'payments.read'), ('operations_manager', 'payments.write'),
    ('operations_manager', 'expenses.write'), ('operations_manager', 'maintenance.write'),
    ('operations_manager', 'reports.read'), ('operations_manager', 'notifications.manage'),

    ('fleet_coordinator', 'vehicles.read'), ('fleet_coordinator', 'availability.manage'),
    ('fleet_coordinator', 'bookings.read'), ('fleet_coordinator', 'maintenance.write'),

    ('accountant', 'bookings.read'), ('accountant', 'payments.read'),
    ('accountant', 'payments.write'), ('accountant', 'expenses.write'),
    ('accountant', 'reports.read'),

    ('viewer', 'vehicles.read'), ('viewer', 'bookings.read'), ('viewer', 'reports.read')
)
INSERT INTO role_permissions (role_id, permission)
SELECT r.id, rp.perm
FROM role_perms rp
JOIN staff_roles r ON r.slug = rp.role_slug
ON CONFLICT (role_id, permission) DO NOTHING;

-- 3. Initial 4-Vehicle Bangladesh Luxury Fleet
INSERT INTO vehicles (
  slug, name_en, name_bn, brand, model, year, category, registration_number,
  color_en, color_bn, transmission, fuel_type, seats, luggage_capacity,
  mileage_limit_km_per_day, base_daily_rate_bdt, weekly_rate_bdt, monthly_rate_bdt,
  extra_day_rate_bdt, extra_hour_rate_bdt, security_deposit_bdt, delivery_charge_bdt,
  late_fee_per_hour_bdt, chauffeur_available, self_drive_available,
  operational_status, is_featured, featured_order,
  description_en, description_bn, terms_en, terms_bn,
  features_en, features_bn, specs,
  insurance_expiry, registration_expiry, fitness_expiry
) VALUES
(
  'toyota-axio-hybrid-2021',
  'Toyota Axio Hybrid',
  'টয়োটা অ্যাক্সিও হাইব্রিড',
  'Toyota',
  'Corolla Axio Hybrid G',
  2021,
  'sedan',
  'DM-GA-39-4812',
  'Metallic Silver',
  'মেটালিক সিলভার',
  'cvt',
  'hybrid',
  4,
  3,
  200,
  4500.00,
  28000.00,
  105000.00,
  4200.00,
  550.00,
  10000.00,
  800.00,
  700.00,
  true,
  true,
  'available',
  true,
  1,
  'Refined Japanese hybrid executive compact sedan tailored for smooth Dhaka city commutes, corporate meetings, and comfortable intercity travel with whisper-quiet cabin acoustics.',
  'ঢাকার মসৃণ সিটি যাতায়াত, কর্পোরেট মিটিং এবং আরামদায়ক ইন্টারসিটি ভ্রমণের জন্য উপযুক্ত নিরবচ্ছিন্ন জাপানি হাইব্রিড এক্সিকিউটিভ সেডান।',
  'Daily 10-hour standard duty within Dhaka Metro; fuel borne by renter unless pre-arranged; valid NID or Passport required at handover.',
  'ঢাকা মেট্রোর মধ্যে দৈনিক ১০ ঘণ্টা স্ট্যান্ডার্ড ডিউটি; পূর্ব-নির্ধারিত প্যাকেজ ছাড়া জ্বালানি ভাড়াটিয়া বহন করবেন; হস্তান্তরের সময় বৈধ এনআইডি বা পাসপোর্ট প্রয়োজন।',
  '["Dual-Zone Climate Control", "Hybrid Eco & EV Drive", "Apple CarPlay & Rear Camera", "Push Start Smart Key", "ABS & 6 Airbags", "Tinted Privacy Glass"]'::jsonb,
  '["ডুয়াল-জোন ক্লাইমেট কন্ট্রোল", "হাইব্রিড ইকো ও ইভি ড্রাইভ", "অ্যাপল কারপ্লে ও রিয়ার ক্যামেরা", "পুশ স্টার্ট স্মার্ট কী", "এবিএস ও ৬ এয়ারব্যাগ", "প্রাইভেসি টিন্টেড গ্লাস"]'::jsonb,
  '{"engine":"1.5L Hybrid Atkinson","power":"99 HP","mileage":"22 km/L","luggage":"3 Suitcases","drive":"FWD"}'::jsonb,
  '2027-06-30',
  '2027-09-15',
  '2027-05-20'
),
(
  'toyota-premio-f-ex-2022',
  'Toyota Premio F-EX',
  'টয়োটা প্রিমিও এফ-ইএক্স',
  'Toyota',
  'Premio F-EX Package',
  2022,
  'luxury',
  'DM-GA-45-9201',
  'Obsidian Black',
  'অবসিডিয়ান ব্ল্যাক',
  'cvt',
  'octane',
  4,
  3,
  220,
  6500.00,
  41000.00,
  155000.00,
  6000.00,
  800.00,
  15000.00,
  1000.00,
  1000.00,
  true,
  false,
  'available',
  true,
  2,
  'Signature obsidian-black Toyota Premio F-EX offering executive rear legroom, woodgrain & brushed alloy accents, and poised highway stability for VIP guests and diplomatic travel.',
  'ভিআইপি অতিথি ও কর্পোরেট ভ্রমণের জন্য এক্সিকিউটিভ লেগরুম, প্রিমিয়াম কেবিন ফিনিশ এবং হাইওয়ে স্থিতিশীলতাসম্পন্ন অবসিডিয়ান ব্ল্যাক টয়োটা প্রিমিও এফ-ইএক্স।',
  'Chauffeur-assisted executive package included; outside-Dhaka allowance applies for overnight trips; security deposit fully refundable upon clean return.',
  'শোফার-সহ এক্সিকিউটিভ প্যাকেজ অন্তর্ভুক্ত; ঢাকার বাইরে রাত্রিযাপনের ক্ষেত্রে অতিরিক্ত ভাতা প্রযোজ্য; সঠিকভাবে গাড়ি ফেরত দিলে সিকিউরিটি ডিপোজিট সম্পূর্ণ ফেরতযোগ্য।',
  '["Executive Rear Armrest", "Optitron Crystal Gauge Cluster", "Nanoe Air Purifier", "Rear Window Sunshade", "HID Projector Headlamps", "Chauffeur Attire Standard"]'::jsonb,
  '["এক্সিকিউটিভ রিয়ার আর্মরেস্ট", "অপটিট্রন ক্রিস্টাল ডিসপ্লে", "ন্যানো এয়ার পিউরিফায়ার", "রিয়ার সানশেড", "এইচআইডি প্রজেক্টর হেডল্যাম্প", "পেশাদার শোফার সুবিধা"]'::jsonb,
  '{"engine":"1.5L VVT-i Octane","power":"109 HP","mileage":"15 km/L","luggage":"3 Large Suitcases","drive":"FWD"}'::jsonb,
  '2027-08-12',
  '2027-11-30',
  '2027-07-01'
),
(
  'toyota-noah-hybrid-x-2022',
  'Toyota Noah Hybrid',
  'টয়োটা নোয়াহ হাইব্রিড',
  'Toyota',
  'Noah Hybrid Si WxB',
  2022,
  'mpv',
  'DM-CHA-19-6634',
  'Pearl Silver',
  'পার্ল সিলভার',
  'cvt',
  'hybrid',
  7,
  5,
  250,
  8500.00,
  54000.00,
  198000.00,
  8000.00,
  1000.00,
  20000.00,
  1200.00,
  1200.00,
  true,
  false,
  'available',
  true,
  3,
  'Executive 7-seater MPV featuring dual power-sliding doors, plush captain seats, rear climate zones, and generous luggage volume for family retreats, airport VIP transfers, and delegations.',
  'পরিবার, এয়ারপোর্ট ভিআইপি ট্রান্সফার ও টিম ভ্রমণের জন্য ডুয়াল পাওয়ার-স্লাইডিং ডোর, ক্যাপ্টেন সিট ও প্রশস্ত লাগেজ সুবিধাসম্পন্ন ৭-সিটের এক্সিকিউটিভ এমপিভি।',
  'Includes experienced highway chauffeur; 250 km daily allowance; tolls and parking billed transparently at actuals.',
  'অভিজ্ঞ হাইওয়ে শোফার অন্তর্ভুক্ত; দৈনিক ২৫০ কিমি সীমা; টোল ও পার্কিং প্রকৃত খরচের ভিত্তিতে হিসাব করা হয়।',
  '["Dual Power Sliding Doors", "7 Captain & Lounge Seats", "Rear Cabin Dual A/C", "360 Surround Parking Camera", "Cruise Control", "USB-C Fast Charging Ports"]'::jsonb,
  '["ডুয়াল পাওয়ার স্লাইডিং ডোর", "৭টি ক্যাপ্টেন ও লাউঞ্জ সিট", "রিয়ার ডুয়াল এসি", "৩৬০ ডিগ্রি ক্যামেরা", "ক্রুজ কন্ট্রোল", "ইউএসবি-সি ফাস্ট চার্জিং"]'::jsonb,
  '{"engine":"1.8L Hybrid Synergy","power":"134 HP","mileage":"19 km/L","luggage":"5 Large Suitcases","drive":"FWD"}'::jsonb,
  '2027-07-22',
  '2027-10-18',
  '2027-06-14'
),
(
  'mitsubishi-outlander-phev-2022',
  'Mitsubishi Outlander',
  'মিতসুবিশি আউটল্যান্ডার',
  'Mitsubishi',
  'Outlander Diamond Edition',
  2022,
  'suv',
  'DM-GHA-21-7704',
  'Graphite Gunmetal',
  'গ্রাফাইট গানমেটাল',
  'automatic',
  'hybrid',
  5,
  4,
  250,
  11000.00,
  70000.00,
  260000.00,
  10500.00,
  1300.00,
  25000.00,
  1500.00,
  1500.00,
  true,
  false,
  'available',
  true,
  4,
  'Commanding all-wheel-control SUV combining quilted leather craftsmanship, elevated ground clearance for Bangladesh highways and hill tracts, and effortless silent hybrid torque.',
  'দেশের মহাসড়ক ও পাহাড়ি পথের জন্য উপযুক্ত উঁচু গ্রাউন্ড ক্লিয়ারেন্স, কুইল্টেড লেদার ইন্টেরিয়র এবং শক্তিশালী হাইব্রিড অল-হুইল ড্রাইভ এসইউভি।',
  'Includes dedicated executive chauffeur; suitable for Dhaka, Chattogram, Sylhet, and Cox''s Bazar intercity corridors.',
  'নিবেদিত এক্সিকিউটিভ শোফার অন্তর্ভুক্ত; ঢাকা, চট্টগ্রাম, সিলেট ও কক্সবাজার ইন্টারসিটি যাত্রার জন্য উপযুক্ত।',
  '["Super All-Wheel Control", "Quilted Charcoal Leather", "Panoramic Glass Sunroof", "Power Tailgate", "Blind Spot Warning", "Premium Acoustic Cabin"]'::jsonb,
  '["সুপার অল-হুইল কন্ট্রোল", "কুইল্টেড চারকোল লেদার", "প্যানোরামিক সানরুফ", "পাওয়ার টেলগেট", "ব্লাইন্ড স্পট ওয়ার্নিং", "প্রিমিয়াম অ্যাকুস্টিক কেবিন"]'::jsonb,
  '{"engine":"2.4L Twin-Motor PHEV","power":"221 HP","mileage":"17 km/L","luggage":"4 Large Suitcases","drive":"AWD"}'::jsonb,
  '2027-09-05',
  '2028-01-10',
  '2027-08-19'
)
ON CONFLICT (slug) DO NOTHING;

-- 4. Vehicle Studio Images
INSERT INTO vehicle_images (vehicle_id, url, alt_en, alt_bn, is_primary, sort_order, width, height)
SELECT v.id, img.url, img.alt_en, img.alt_bn, img.is_primary, img.sort_order, 1600, 900
FROM (
  VALUES
    ('toyota-axio-hybrid-2021', '/images/cars/axio-main.webp', 'Toyota Axio Hybrid exterior studio view', 'টয়োটা অ্যাক্সিও হাইব্রিড এক্সটেরিয়র স্টুডিও ভিউ', true, 1),
    ('toyota-axio-hybrid-2021', '/images/cars/axio-interior.webp', 'Toyota Axio Hybrid cabin interior', 'টয়োটা অ্যাক্সিও হাইব্রিড কেবিন ইন্টেরিয়র', false, 2),
    ('toyota-premio-f-ex-2022', '/images/cars/premio-main.webp', 'Toyota Premio F-EX obsidian exterior', 'টয়োটা প্রিমিও এফ-ইএক্স এক্সটেরিয়র', true, 1),
    ('toyota-premio-f-ex-2022', '/images/cars/premio-interior.webp', 'Toyota Premio F-EX executive cabin', 'টয়োটা প্রিমিও এফ-ইএক্স এক্সিকিউটিভ কেবিন', false, 2),
    ('toyota-noah-hybrid-x-2022', '/images/cars/noah-main.webp', 'Toyota Noah Hybrid executive MPV exterior', 'টয়োটা নোয়াহ হাইব্রিড এক্সিকিউটিভ এমপিভি', true, 1),
    ('toyota-noah-hybrid-x-2022', '/images/cars/noah-interior.webp', 'Toyota Noah Hybrid captain seat cabin', 'টয়োটা নোয়াহ হাইব্রিড ক্যাপ্টেন সিট কেবিন', false, 2),
    ('mitsubishi-outlander-phev-2022', '/images/cars/outlander-main.webp', 'Mitsubishi Outlander SUV exterior', 'মিতসুবিশি আউটল্যান্ডার এসইউভি এক্সটেরিয়র', true, 1),
    ('mitsubishi-outlander-phev-2022', '/images/cars/outlander-interior.webp', 'Mitsubishi Outlander luxury cockpit', 'মিতসুবিশি আউটল্যান্ডার ককপিট ইন্টেরিয়র', false, 2)
) AS img(slug, url, alt_en, alt_bn, is_primary, sort_order)
JOIN vehicles v ON v.slug = img.slug
WHERE NOT EXISTS (
  SELECT 1 FROM vehicle_images vi WHERE vi.vehicle_id = v.id AND vi.url = img.url
);

-- 5. Default Pricing Rules & Coupon
INSERT INTO pricing_rules (name_en, name_bn, rule_type, multiplier, flat_adjustment_bdt, min_days, is_active, priority)
SELECT 'Extended 5+ Day Courtesy Tier', '৫+ দিনের বিশেষ ছাড়', 'duration_discount', 0.9500, 0, 5, true, 10
WHERE NOT EXISTS (SELECT 1 FROM pricing_rules WHERE name_en = 'Extended 5+ Day Courtesy Tier');

INSERT INTO coupons (code, description_en, description_bn, discount_type, discount_value, min_order_bdt, max_discount_bdt, is_active)
VALUES
  ('SHRABON5', '5% Welcome Courtesy on First Chauffeur Booking', 'প্রথম শোফার বুকিংয়ে ৫% স্বাগত ছাড়', 'percentage', 5.00, 4000.00, 2500.00, true)
ON CONFLICT (code) DO NOTHING;

-- 6. Bilingual Website CMS Content & Operational Settings
INSERT INTO website_content (section_key, content_en, content_bn) VALUES
(
  'brand',
  '{
    "name": "Ventures Travel",
    "shortName": "Ventures",
    "tagline": "Your Journey. Your Freedom. Car Rental & Travel Services Across Bangladesh",
    "defaultLocale": "en",
    "currency": "BDT",
    "currencySymbol": "৳",
    "logoUrl": "/images/brand-logo.png",
    "faviconUrl": "/icons/icon-192.png",
    "phone": "+880 1760-366666",
    "whatsapp": "+8801760366666",
    "email": "info@venturestravel.com",
    "address": "Lake City Concord Shopping Complex, Khilkhet, Dhaka 1229",
    "hours": "Daily 07:00 AM – 11:30 PM (24/7 Confirmed Dispatch)"
  }'::jsonb,
  '{
    "name": "Ventures Travel",
    "shortName": "ভেঞ্চারস",
    "tagline": "আপনার যাত্রা, আপনার স্বাধীনতা — বাংলাদেশজুড়ে কার রেন্টাল ও ট্রাভেল সার্ভিস",
    "defaultLocale": "bn",
    "currency": "BDT",
    "currencySymbol": "৳",
    "logoUrl": "/images/brand-logo.png",
    "faviconUrl": "/icons/icon-192.png",
    "phone": "+৮৮০ ১৭৬০-৩৬৬৬৬৬",
    "whatsapp": "+8801760366666",
    "email": "info@venturestravel.com",
    "address": "লেক সিটি কনকর্ড শপিং কমপ্লেক্স, খিলক্ষেত, ঢাকা ১২২৯",
    "hours": "প্রতিদিন সকাল ৭:০০ – রাত ১১:৩০ (নিশ্চিত বুকিংয়ে ২৪/৭ সেবা)"
  }'::jsonb
),
(
  'hero',
  '{
    "eyebrow": "VENTURES TRAVEL • DHAKA & ALL BANGLADESH",
    "title": "Your Journey. Your Freedom.",
    "subtitle": "Reserve verified hybrid sedans, executive MPVs, and commanding SUVs without creating an account. Instant availability verification, transparent BDT pricing, and dedicated concierge confirmation.",
    "primaryCta": "Explore Fleet",
    "secondaryCta": "Instant Availability",
    "heroImage": "/images/hero-car.webp",
    "stats": [
      { "label": "Fleet Verification", "value": "100%" },
      { "label": "Account Needed", "value": "Zero" },
      { "label": "Response Target", "value": "< 15m" }
    ]
  }'::jsonb,
  '{
    "eyebrow": "ঢাকা এক্সিকিউটিভ ফ্লিট • সম্পূর্ণ স্বচ্ছ সেবা",
    "title": "আভিজাত্য ও নির্ভুলতার অনন্য ভ্রমণ অভিজ্ঞতা।",
    "subtitle": "কোনো অ্যাকাউন্ট খোলা ছাড়াই যাচাইকৃত হাইব্রিড সেডান, এক্সিকিউটিভ এমপিভি ও এসইউভি বুক করুন। রিয়েল-টাইম প্রাপ্যতা যাচাই ও স্বচ্ছ টাকা মূল্যায়ন।",
    "primaryCta": "গাড়ি দেখুন",
    "secondaryCta": "প্রাপ্যতা যাচাই",
    "heroImage": "/images/hero-car.webp",
    "stats": [
      { "label": "যাচাইকৃত ফ্লিট", "value": "১০০%" },
      { "label": "অ্যাকাউন্ট প্রয়োজন", "value": "না" },
      { "label": "সাড়া প্রদানের সময়", "value": "< ১৫ মি." }
    ]
  }'::jsonb
),
(
  'about',
  '{
    "title": "Why Discerning Travelers Choose Ventures Travel",
    "subtitle": "Built around punctuality, spotless vehicle preparation, and zero hidden surcharges.",
    "story": "Ventures Travel operates a curated executive fleet from Lake City Concord Shopping Complex, Khilkhet, Dhaka 1229 under Founder & CEO Syed Rasekul Islam with strict mechanical checklists, sanitized interiors, and direct WhatsApp dispatch.",
    "pillars": [
      { "title": "Guest-First Booking", "desc": "Reserve in under 90 seconds with zero registration friction and a private encrypted tracking link." },
      { "title": "Live Schedule Integrity", "desc": "Every confirmed booking locks the calendar at database level — never double-booked." },
      { "title": "Transparent BDT Breakdown", "desc": "Daily, weekly, and monthly rates calculated clearly before you submit your request." },
      { "title": "Dhaka & Intercity Ready", "desc": "Airport meet-and-greet, Banani/Gulshan hub pickup, or full-day intercity chauffeur service." }
    ],
    "reviews": [
      { "name": "Tariq Mahmud", "role": "Corporate Director, Gulshan", "quote": "Immaculate Premio F-EX delivered right on time at Hazrat Shahjalal Airport. Zero paperwork clutter." },
      { "name": "Nusrat Jahan", "role": "Architect, Dhanmondi", "quote": "Booked the Noah Hybrid for our family trip to Sylhet without making an account. Transparent BDT billing." },
      { "name": "Rashedul Karim", "role": "Visiting Consultant", "quote": "Cleanest cabin and most responsive WhatsApp coordination I have experienced in Dhaka." }
    ]
  }'::jsonb,
  '{
    "title": "কেন বিচক্ষণ ভ্রমণকারীরা ভেনচারস ট্রাভেল বেছে নেন",
    "subtitle": "সময়ানুবর্তিতা, নিখুঁত গাড়ির প্রস্তুতি এবং সম্পূর্ণ স্বচ্ছ ভাড়ার নিশ্চয়তা।",
    "story": "ভেনচারস ট্রাভেল খিলক্ষেত লেক সিটি কনকর্ড শপিং কমপ্লেক্স থেকে পরিচালিত একটি প্রিমিয়াম কার রেন্টাল ও ট্রাভেল ফ্লিট—প্রতিটি যাত্রার আগে কঠোর যান্ত্রিক পরীক্ষা, পরিচ্ছন্ন কেবিন এবং সরাসরি ফোন ও হোয়াটসঅ্যাপ সমন্বয় নিশ্চিত করা হয়।",
    "pillars": [
      { "title": "অ্যাকাউন্টবিহীন বুকিং", "desc": "লগইন বা পাসওয়ার্ডের ঝামেলা ছাড়াই ৯০ সেকেন্ডে অনুরোধ জমা দিন ও সুরক্ষিত ট্র্যাকিং লিংক পান।" },
      { "title": "ডাটাবেস-নির্ভর সময়সূচি", "desc": "প্রতিটি নিশ্চিত বুকিং তাৎক্ষণিকভাবে ক্যালেন্ডারে লক হয়—ডাবল বুকিংয়ের কোনো সুযোগ নেই।" },
      { "title": "স্বচ্ছ টাকা (৳) হিসাব", "desc": "দৈনিক, সাপ্তাহিক ও মাসিক ভাড়ার বিস্তারিত হিসাব অনুরোধ পাঠানোর আগেই স্পষ্টভাবে দেখুন।" },
      { "title": "ঢাকা ও আন্তঃজেলা সেবা", "desc": "বিমানবন্দর পিকআপ, বনানী-গুলশান ডেলিভারি কিংবা আন্তঃজেলা শোফার সেবা।" }
    ],
    "reviews": [
      { "name": "তারিক মাহমুদ", "role": "কর্পোরেট ডিরেক্টর, গুলশান", "quote": "হযরত শাহজালাল বিমানবন্দরে একদম সময়মতো প্রিমিও এফ-ইএক্স পৌঁছে দেওয়া হয়েছে। ঝামেলামুক্ত অভিজ্ঞতা।" },
      { "name": "নুসরাত জাহান", "role": "স্থপতি, ধানমন্ডি", "quote": "কোনো অ্যাকাউন্ট না খুলেই সিলেট ভ্রমণের জন্য নোয়াহ হাইব্রিড বুক করেছি। ভাড়ার হিসাব একদম স্বচ্ছ।" },
      { "name": "রাশেদুল করিম", "role": "ভিজিটিং কনসালট্যান্ট", "quote": "ঢাকায় আমার দেখা সবচেয়ে পরিচ্ছন্ন গাড়ি এবং দ্রুততম হোয়াটসঅ্যাপ কনফার্মেশন সেবা।" }
    ]
  }'::jsonb
),
(
  'faq',
  '{
    "items": [
      { "q": "Do I need to create an account to book a vehicle?", "a": "No. Ventures Travel is 100% guest-first. Submit your request with your name, mobile number, and pickup details, and you will receive an unguessable tracking link instantly." },
      { "q": "How is my booking confirmed?", "a": "Once you submit a rental request, our operations desk receives an instant notification, verifies route details, and updates your booking to Confirmed—at which point your vehicle dates are locked." },
      { "q": "Which payment methods are supported?", "a": "We accept Cash upon handover, bKash, Nagad, Rocket, Bank Transfer, and verified online card payments in BDT (৳). Security deposits are tracked separately and refunded upon clean return." },
      { "q": "Can I book a vehicle for airport pickup or outside Dhaka?", "a": "Yes. Select Hazrat Shahjalal International Airport pickup or specify your intercity destination in the booking form." }
    ]
  }'::jsonb,
  '{
    "items": [
      { "q": "গাড়ি বুক করতে কি অ্যাকাউন্ট খুলতে হবে?", "a": "না। ভেনচারস ট্রাভেল সম্পূর্ণ গেস্ট-ভিত্তিক। আপনার নাম, মোবাইল নম্বর ও পিকআপ তথ্য দিয়ে অনুরোধ জমা দিলেই একটি সুরক্ষিত ট্র্যাকিং লিংক পাবেন।" },
      { "q": "আমার বুকিং কীভাবে নিশ্চিত হবে?", "a": "অনুরোধ জমা দেওয়ার সাথে সাথে আমাদের অপারেশনস টিম তাৎক্ষণিক পুশ নোটিফিকেশন পায়, তথ্য যাচাই করে বুকিং কনফার্ম করে এবং গাড়ির তারিখ লক করে।" },
      { "q": "কোন কোন পেমেন্ট মাধ্যম গ্রহণযোগ্য?", "a": "হস্তান্তরের সময় নগদ টাকা, বিকাশ, নগদ, রকেট, ব্যাংক ট্রান্সফার এবং ভেরিফাইড অনলাইন পেমেন্ট (BDT ৳) গ্রহণ করা হয়। সিকিউরিটি ডিপোজিট আলাদাভাবে সংরক্ষিত থাকে।" },
      { "q": "বিমানবন্দর পিকআপ বা ঢাকার বাইরে কি বুকিং নেওয়া যায়?", "a": "হ্যাঁ। বুকিং ফর্মে বিমানবন্দর পিকআপ নির্বাচন করুন অথবা আপনার গন্তব্যের বিবরণ উল্লেখ করুন।" }
    ]
  }'::jsonb
),
(
  'policies',
  '{
    "termsTitle": "Rental Terms & Conditions",
    "termsBody": "1. All confirmed bookings follow the [pickup, return) interval schedule with a standard turnaround inspection buffer.\n2. Security deposits are held separately from rental fees and refunded after post-return inspection.\n3. Cancellations requested at least 24 hours before pickup incur zero administrative penalty.\n4. Fuel, highway tolls, and parking fees are settled transparently per the chosen package.",
    "privacyTitle": "Guest Privacy & Data Protection",
    "privacyBody": "Ventures Travel collects only essential booking information (name, phone number, itinerary, and optional license/email) strictly to fulfill your rental. Guest tracking links use cryptographic unguessable tokens; no personal records are exposed via public URLs or cached offline."
  }'::jsonb,
  '{
    "termsTitle": "ভাড়ার শর্তাবলি ও নীতিমালা",
    "termsBody": "১. সকল নিশ্চিত বুকিং [পিকআপ, রিটার্ন) সময়সীমা এবং নির্ধারিত টার্নঅ্যারাউন্ড বাফার অনুসরণ করে।\n২. সিকিউরিটি ডিপোজিট মূল ভাড়া থেকে আলাদাভাবে সংরক্ষিত হয় এবং গাড়ি যাচাই শেষে ফেরত দেওয়া হয়।\n৩. পিকআপের অন্তত ২৪ ঘণ্টা আগে বাতিল করলে কোনো অতিরিক্ত চার্জ প্রযোজ্য নয়।\n৪. প্যাকেজ অনুযায়ী জ্বালানি, টোল ও পার্কিং খরচ স্বচ্ছভাবে হিসাব করা হয়।",
    "privacyTitle": "গেস্ট গোপনীয়তা ও তথ্য সুরক্ষা",
    "privacyBody": "ভেনচারস ট্রাভেল কেবল আপনার ভাড়ার সেবা নিশ্চিত করতে প্রয়োজনীয় তথ্য (নাম, মোবাইল নম্বর ও যাত্রার সময়সূচি) সংগ্রহ করে। গেস্ট ট্র্যাকিং লিংক ক্রিপ্টোগ্রাফিক টোকেন দ্বারা সুরক্ষিত।"
  }'::jsonb
),
(
  'availability_settings',
  '{
    "turnaroundBufferMinutes": 60,
    "pendingBlocksDates": true,
    "holdDurationMinutes": 30,
    "allowHoldExtension": true,
    "maxHoldExtensions": 2
  }'::jsonb,
  '{
    "turnaroundBufferMinutes": 60,
    "pendingBlocksDates": true,
    "holdDurationMinutes": 30,
    "allowHoldExtension": true,
    "maxHoldExtensions": 2
  }'::jsonb
),
(
  'booking_settings',
  '{
    "requireEmail": false,
    "requireDrivingLicense": false,
    "enableCouponField": true,
    "enableDeliveryChoice": true,
    "enableSelfDriveOption": true,
    "defaultPickupLocations": [
      "Khilkhet Hub — Lake City Concord, Dhaka 1229",
      "Hazrat Shahjalal International Airport (DAC)",
      "Gulshan 2 Circle Delivery",
      "Banani Road 11 Delivery",
      "Dhanmondi 27 Delivery",
      "Uttara Sector 7 Delivery"
    ]
  }'::jsonb,
  '{
    "requireEmail": false,
    "requireDrivingLicense": false,
    "enableCouponField": true,
    "enableDeliveryChoice": true,
    "enableSelfDriveOption": true,
    "defaultPickupLocations": [
      "খিলক্ষেত হাব — লেক সিটি কনকর্ড, ঢাকা ১২২৯",
      "হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দর (DAC)",
      "গুলশান ২ ডেলিভারি",
      "বনানী রোড ১১ ডেলিভারি",
      "ধানমন্ডি ২৭ ডেলিভারি",
      "উত্তরা সেক্টর ৭ ডেলিভারি"
    ]
  }'::jsonb
),
(
  'footer',
  '{
    "copyright": "Ventures Travel. All rights reserved.",
    "legalNote": "Your Journey. Your Freedom. — Lake City Concord, Khilkhet, Dhaka 1229."
  }'::jsonb,
  '{
    "copyright": "ভেনচারস ট্রাভেল। সর্বস্বত্ব সংরক্ষিত।",
    "legalNote": "আপনার যাত্রা, আপনার স্বাধীনতা — লেক সিটি কনকর্ড, খিলক্ষেত, ঢাকা ১২২৯।"
  }'::jsonb
)
ON CONFLICT (section_key) DO NOTHING;
