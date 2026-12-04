export type Locale = 'en' | 'bn';
export type ThemeMode = 'dark' | 'light' | 'system';

export type VehicleCategory = 'sedan' | 'suv' | 'mpv' | 'luxury' | 'compact' | 'microbus';
export type TransmissionType = 'automatic' | 'manual' | 'cvt';
export type FuelType = 'hybrid' | 'petrol' | 'octane' | 'diesel' | 'cng' | 'ev';
export type OperationalStatus = 'available' | 'maintenance' | 'archived';

export type BookingStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'confirmed'
  | 'active'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type PaymentCategory = 'rental' | 'security_deposit' | 'late_fee' | 'damage_charge';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank_transfer' | 'sslcommerz' | 'card';

export interface VehicleImage {
  id: string;
  vehicle_id: string;
  url: string;
  storage_path?: string | null;
  alt_en?: string | null;
  alt_bn?: string | null;
  is_primary: boolean;
  sort_order: number;
  width?: number | null;
  height?: number | null;
}

export interface Vehicle {
  id: string;
  slug: string;
  name_en: string;
  name_bn: string;
  brand: string;
  model: string;
  year: number;
  category: VehicleCategory;
  registration_number: string;
  color_en?: string | null;
  color_bn?: string | null;
  transmission: TransmissionType;
  fuel_type: FuelType;
  seats: number;
  luggage_capacity: number;
  mileage_limit_km_per_day?: number | null;
  base_daily_rate_bdt: number;
  weekly_rate_bdt?: number | null;
  monthly_rate_bdt?: number | null;
  extra_day_rate_bdt?: number | null;
  extra_hour_rate_bdt?: number | null;
  security_deposit_bdt: number;
  delivery_charge_bdt: number;
  late_fee_per_hour_bdt: number;
  chauffeur_available: boolean;
  self_drive_available: boolean;
  operational_status: OperationalStatus;
  is_featured: boolean;
  featured_order: number;
  description_en?: string | null;
  description_bn?: string | null;
  terms_en?: string | null;
  terms_bn?: string | null;
  features_en: string[];
  features_bn: string[];
  specs: Record<string, string>;
  insurance_expiry?: string | null;
  registration_expiry?: string | null;
  fitness_expiry?: string | null;
  images?: VehicleImage[];
  effective_status?: 'available' | 'rented' | 'temporarily_unavailable' | 'maintenance' | 'pending_hold' | 'archived';
  unavailable_until?: string | null;
  unavailable_reason?: string | null;
}

export interface AvailabilityCheckResult {
  available: boolean;
  conflict_type: string | null;
  conflict_id?: string | null;
  conflict_until?: string | null;
  is_indefinite?: boolean;
  reason?: string | null;
}

export interface PriceBreakdown {
  pricing_tier: 'daily' | 'weekly' | 'monthly' | 'custom';
  duration_hours: number;
  duration_days: number;
  extra_days: number;
  extra_hours: number;
  base_rate_bdt: number;
  base_subtotal_bdt: number;
  seasonal_adjustment_bdt: number;
  delivery_charge_bdt: number;
  chauffeur_fee_bdt: number;
  discount_bdt: number;
  coupon_code: string | null;
  rental_total_bdt: number;
  security_deposit_bdt: number;
  grand_total_with_deposit_bdt: number;
  applied_rules: string[];
}

export interface BookingSummary {
  id: string;
  booking_code: string;
  vehicle_id: string;
  customer_id: string;
  status: BookingStatus;
  pickup_datetime: string;
  return_datetime: string;
  effective_return_datetime: string;
  actual_return_datetime?: string | null;
  pickup_location: string;
  dropoff_location?: string | null;
  delivery_preference: 'pickup_hub' | 'dhaka_delivery' | 'airport_pickup' | 'chauffeur_included';
  drive_mode: 'with_driver' | 'self_drive';
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  driving_license_details?: string | null;
  customer_notes?: string | null;
  admin_notes?: string | null;
  cancellation_reason?: string | null;
  rejection_reason?: string | null;
  coupon_code?: string | null;
  hold_active: boolean;
  hold_expires_at?: string | null;
  hold_extended_count: number;
  estimated_total_bdt: number;
  final_total_bdt: number;
  security_deposit_bdt: number;
  paid_rental_bdt: number;
  paid_deposit_bdt: number;
  late_fee_bdt: number;
  created_at: string;
  vehicle?: Partial<Vehicle>;
  price_snapshot?: PriceBreakdown & { is_locked: boolean; locked_at?: string | null };
}

export interface AvailabilityBlock {
  id: string;
  vehicle_id?: string | null;
  start_datetime: string;
  end_datetime?: string | null;
  is_indefinite: boolean;
  block_type: string;
  reason: string;
  is_active: boolean;
  created_at: string;
  vehicle_name_en?: string;
}

export interface AdminUserSession {
  id: string;
  email: string;
  full_name: string;
  role_slug: string;
  role_name: string;
  permissions: string[];
}
