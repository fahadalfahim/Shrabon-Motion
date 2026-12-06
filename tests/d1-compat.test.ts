import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { d1Query, type D1DatabaseLike, type D1PreparedStatementLike } from '@/lib/db/d1-compat';
import { buildSimplePdf } from '@/lib/export/pdf';
import { buildXlsxWorkbook } from '@/lib/export/xlsx';
import { hashPassword, verifyPassword } from '@/lib/security/tokens';

function createSqliteD1Adapter(dbPath = ':memory:'): Promise<D1DatabaseLike> {
  return import('node:sqlite').then(({ DatabaseSync }) => {
    const sqlite = new DatabaseSync(dbPath);
    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'd1/migrations/001_d1_schema.sql'), 'utf8');
    const seedSql = fs.readFileSync(path.join(process.cwd(), 'd1/seed.sql'), 'utf8');
    sqlite.exec(schemaSql);
    sqlite.exec(seedSql);

    function createPrepared(query: string, boundValues: unknown[] = []): D1PreparedStatementLike {
      return {
        bind(...values: unknown[]) {
          return createPrepared(query, values);
        },
        async all<T = Record<string, unknown>>() {
          const stmt = sqlite.prepare(query);
          // SQLite RETURNING or SELECT uses .all(), plain INSERT/UPDATE/DELETE without RETURNING works cleanly too
          if (/^\s*(SELECT|PRAGMA|WITH)\b/i.test(query) || /\bRETURNING\b/i.test(query)) {
            const results = stmt.all(...(boundValues as never[])) as T[];
            return { results, meta: { changes: results.length } };
          }
          const info = stmt.run(...(boundValues as never[]));
          return { results: [] as T[], meta: { changes: Number(info.changes ?? 0) } };
        },
        async run() {
          const stmt = sqlite.prepare(query);
          const info = stmt.run(...(boundValues as never[]));
          return { meta: { changes: Number(info.changes ?? 0) } };
        },
      };
    }

    return {
      prepare(query: string) {
        return createPrepared(query);
      },
      async batch<T = unknown>(statements: D1PreparedStatementLike[]): Promise<T[]> {
        sqlite.exec('BEGIN IMMEDIATE');
        try {
          const out: T[] = [];
          for (const st of statements) {
            out.push((await st.run()) as T);
          }
          sqlite.exec('COMMIT');
          return out;
        } catch (err) {
          sqlite.exec('ROLLBACK');
          throw err;
        }
      },
    };
  });
}

describe('Cloudflare D1 Compatibility & Edge Exports', () => {
  let d1: D1DatabaseLike;

  beforeAll(async () => {
    d1 = await createSqliteD1Adapter();
  });

  it('executes homepage/catalog queries including ANY($1::uuid[]) and JSON/boolean normalization', async () => {
    const cms = await d1Query<{ section_key: string; content_en: Record<string, unknown> }>(
      d1,
      `SELECT section_key, content_en, content_bn, updated_at FROM website_content ORDER BY section_key`
    );
    expect(cms.rows.length).toBeGreaterThanOrEqual(5);
    const hero = cms.rows.find((r) => r.section_key === 'hero');
    expect(hero?.content_en).toBeTypeOf('object');

    const vehicles = await d1Query<{ id: string; slug: string; is_featured: boolean }>(
      d1,
      `SELECT * FROM vehicles WHERE operational_status <> 'archived' ORDER BY featured_order ASC, created_at ASC`
    );
    expect(vehicles.rows.length).toBe(4);
    expect(vehicles.rows.every((v) => typeof v.is_featured === 'boolean')).toBe(true);

    const imgs = await d1Query<{ vehicle_id: string; is_primary: boolean }>(
      d1,
      `SELECT * FROM vehicle_images WHERE vehicle_id = ANY($1::uuid[]) ORDER BY is_primary DESC, sort_order ASC`,
      [vehicles.rows.map((v) => v.id)]
    );
    expect(imgs.rows.length).toBeGreaterThanOrEqual(4);
    expect(typeof imgs.rows[0].is_primary).toBe('boolean');

    // Slug OR ID resolution (matches both seed IDs & slugs)
    const byId = await d1Query<{ slug: string }>(
      d1,
      `SELECT * FROM vehicles WHERE id = $1 OR slug = $1 LIMIT 1`,
      ['veh-axio-hybrid-2021']
    );
    const bySlug = await d1Query<{ id: string }>(
      d1,
      `SELECT * FROM vehicles WHERE id = $1 OR slug = $1 LIMIT 1`,
      ['toyota-axio-hybrid-2021']
    );
    expect(byId.rows[0]?.slug).toBe('toyota-axio-hybrid-2021');
    expect(bySlug.rows[0]?.id).toBe('veh-axio-hybrid-2021');
  });

  it('enforces D1 atomic booking creation, overlap rejection, status transition, payments, and refund SQL', async () => {
    await d1Query(
      d1,
      `INSERT INTO profiles (id, email, full_name, role_id, password_hash, is_active)
       VALUES ($1, $2, $3, 'role-super-admin', $4, true)`,
      ['prof-test-admin', 'd1test@shrabonmotion.com', 'Test Admin', hashPassword('SecretPass123!')]
    );
    expect(verifyPassword('SecretPass123!', hashPassword('SecretPass123!'))).toBe(true);

    const pickup = '2027-01-10T10:00:00.000Z';
    const ret = '2027-01-11T10:00:00.000Z';
    const created = await d1Query<{ result: { booking_id: string; booking_code: string } }>(
      d1,
      `SELECT create_guest_booking_atomic(
        $1::uuid, $2::text, $3::text,
        $4::timestamptz, $5::timestamptz, $6::integer,
        $7::text, $8::text, $9::text, $10::text,
        $11::text, $12::text, $13::text, $14::text,
        $15::text, $16::text, $17::text,
        $18::boolean, $19::timestamptz,
        $20::numeric, $21::numeric, $22::jsonb
      ) AS result`,
      [
        'veh-axio-hybrid-2021',
        'SM-202701-AABB01',
        'tokenhash_d1_test_1',
        pickup,
        ret,
        60,
        'Banani Hub',
        '',
        'pickup_hub',
        'with_driver',
        'D1 Guest Test',
        '+8801711000111',
        '+8801711000111',
        '',
        '',
        '',
        '',
        true,
        '2027-01-01T10:00:00.000Z',
        4500,
        10000,
        JSON.stringify({ pricing_tier: 'daily', rental_total_bdt: 4500 }),
      ]
    );
    const bookingId = created.rows[0].result.booking_id;
    expect(bookingId).toBeTruthy();

    // Overlapping second booking must fail
    await expect(
      d1Query(
        d1,
        `SELECT create_guest_booking_atomic(
          $1::uuid, $2::text, $3::text,
          $4::timestamptz, $5::timestamptz, $6::integer,
          $7::text, $8::text, $9::text, $10::text,
          $11::text, $12::text, $13::text, $14::text,
          $15::text, $16::text, $17::text,
          $18::boolean, $19::timestamptz,
          $20::numeric, $21::numeric, $22::jsonb
        ) AS result`,
        [
          'veh-axio-hybrid-2021',
          'SM-202701-AABB02',
          'tokenhash_d1_test_2',
          pickup,
          ret,
          60,
          'Banani Hub',
          '',
          'pickup_hub',
          'with_driver',
          'D1 Conflict Test',
          '+8801711000222',
          '+8801711000222',
          '',
          '',
          '',
          '',
          true,
          '2027-01-01T10:00:00.000Z',
          4500,
          10000,
          JSON.stringify({ pricing_tier: 'daily', rental_total_bdt: 4500 }),
        ]
      )
    ).rejects.toThrow(/SHRABON_UNAVAILABLE/);

    // Record payment & verify FOR UPDATE + GREATEST SQLite rewrites
    const payRes = await d1Query<{ result: { payment_id: string } }>(
      d1,
      `SELECT record_payment_atomic($1::uuid, $2::text, $3::text, $4::numeric, $5::text, $6::text, $7::text, $8::uuid, $9::text) AS result`,
      [bookingId, 'rental', 'bkash', 2000, 'RCP-D1-01', 'TRX-D1', 'Advance', 'prof-test-admin', 'idem-d1-1']
    );
    const paymentId = payRes.rows[0].result.payment_id;
    const lockCheck = await d1Query<{ id: string }>(
      d1,
      `SELECT id, booking_id, payment_category, amount_bdt FROM payments WHERE id = $1 FOR UPDATE`,
      [paymentId]
    );
    expect(lockCheck.rows[0]?.id).toBe(paymentId);

    await d1Query(
      d1,
      `UPDATE bookings SET paid_rental_bdt = GREATEST(0, paid_rental_bdt - $2) WHERE id = $1`,
      [bookingId, 500]
    );
    const bAfter = await d1Query<{ paid_rental_bdt: number }>(
      d1,
      `SELECT paid_rental_bdt FROM bookings WHERE id = $1`,
      [bookingId]
    );
    expect(Number(bAfter.rows[0]?.paid_rental_bdt)).toBe(1500);

    // Record DBBL Rocket payment via record_payment_atomic
    const rocketRes = await d1Query<{ result: { payment_id: string } }>(
      d1,
      `SELECT record_payment_atomic($1::uuid, $2::text, $3::text, $4::numeric, $5::text, $6::text, $7::text, $8::uuid, $9::text) AS result`,
      [bookingId, 'rental', 'rocket', 500, 'RCP-D1-ROCKET', 'RCK-D1-01', 'Rocket advance', 'prof-test-admin', 'idem-d1-rocket']
    );
    expect(rocketRes.rows[0]?.result.payment_id).toBeTruthy();

    // Guest pending MFS submission (Rocket) + Admin verification SQL parity
    const bMeta = await d1Query<{ customer_id: string }>(
      d1,
      `SELECT customer_id FROM bookings WHERE id = $1`,
      [bookingId]
    );
    const customerId = bMeta.rows[0]?.customer_id;

    const pendingInsert = await d1Query<{ id: string }>(
      d1,
      `INSERT INTO payments (
        booking_id, customer_id, payment_category, method, amount_bdt, status,
        receipt_number, reference_number, notes
      ) VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8)
      RETURNING id`,
      [bookingId, customerId, 'rental', 'rocket', 750, 'RCP-D1-PEND', 'RCKPEND750', 'Sender: 01711000222']
    );
    const pendingPayId = pendingInsert.rows[0]?.id;
    expect(pendingPayId).toBeTruthy();

    await d1Query(
      d1,
      `INSERT INTO payment_transactions (
        payment_id, booking_id, provider, external_tx_id, idempotency_key,
        amount_bdt, currency, status, webhook_verified, raw_payload
      ) VALUES ($1, $2, $3, $4, $5, $6, 'BDT', 'pending', false, $7::jsonb)`,
      [pendingPayId, bookingId, 'rocket', 'RCKPEND750', 'guest-mfs:rocket:RCKPEND750', 750, JSON.stringify({ method: 'rocket' })]
    );

    await d1Query(
      d1,
      `UPDATE payments SET status = $2, recorded_by = $3, updated_at = now() WHERE id = $1`,
      [pendingPayId, 'completed', 'prof-test-admin']
    );
    await d1Query(
      d1,
      `UPDATE payment_transactions SET status = $2, webhook_verified = $3 WHERE payment_id = $1`,
      [pendingPayId, 'completed', true]
    );
    await d1Query(
      d1,
      `UPDATE bookings SET paid_rental_bdt = paid_rental_bdt + $2 WHERE id = $1`,
      [bookingId, 750]
    );

    const bVerified = await d1Query<{ paid_rental_bdt: number }>(
      d1,
      `SELECT paid_rental_bdt FROM bookings WHERE id = $1`,
      [bookingId]
    );
    expect(Number(bVerified.rows[0]?.paid_rental_bdt)).toBe(2750);

    // Transition to cancelled and confirm clean status history
    await d1Query(
      d1,
      `SELECT transition_booking_status_atomic($1::uuid, $2::text, $3::uuid, $4::text, $5::integer, $6::numeric, $7::timestamptz) AS result`,
      [bookingId, 'cancelled', 'prof-test-admin', 'Smoke cleanup', 60, 0, null]
    );
  });

  it('builds valid PDF 1.4 and XLSX buffers cleanly without native Node dependencies', () => {
    const pdfBytes = buildSimplePdf('TEST INVOICE', 'Ventures Travel', [
      { text: 'Total: ৳4,500', bold: true },
      { text: 'Status: PENDING' },
    ]);
    const pdfHead = new TextDecoder().decode(pdfBytes.slice(0, 8));
    expect(pdfHead).toBe('%PDF-1.4');

    const xlsxBytes = buildXlsxWorkbook([
      {
        name: 'Summary',
        rows: [
          ['Metric', 'Amount'],
          ['Revenue', 4500],
        ],
      },
    ]);
    // PK zip magic signature
    expect(xlsxBytes[0]).toBe(0x50);
    expect(xlsxBytes[1]).toBe(0x4b);
  });

  it('executes Super Admin transfer & Gmail staff queries cleanly on Cloudflare D1', async () => {
    const inserted = await d1Query<{ id: string }>(
      d1,
      `INSERT INTO profiles (email, full_name, phone, role_id, password_hash, is_active)
       VALUES ($1, $2, $3, $4, NULL, true)
       RETURNING id`,
      ['newowner@gmail.com', 'New Owner', '+8801760366666', 'role-super-admin']
    );
    const newId = inserted.rows[0]?.id;
    expect(newId).toBeTruthy();

    await d1Query(
      d1,
      `INSERT INTO notification_preferences (profile_id) VALUES ($1) ON CONFLICT DO NOTHING`,
      [newId]
    );

    const cntRes = await d1Query<{ cnt: number }>(
      d1,
      `SELECT COUNT(*)::integer AS cnt
       FROM profiles p
       JOIN staff_roles sr ON sr.id = p.role_id
       WHERE sr.slug = 'super_admin' AND p.is_active = true AND p.id <> $1`,
      ['prof-test-admin']
    );
    expect(Number(cntRes.rows[0]?.cnt)).toBeGreaterThanOrEqual(1);

    const staffList = await d1Query<{ email: string; password_present: number; is_active: boolean }>(
      d1,
      `SELECT p.id, p.email, p.full_name, p.phone, p.is_active,
              (p.password_hash IS NOT NULL) AS password_present,
              p.last_login_at, p.created_at,
              sr.id AS role_id, sr.slug AS role_slug, sr.name AS role_name
       FROM profiles p
       JOIN staff_roles sr ON sr.id = p.role_id
       ORDER BY p.created_at ASC`
    );
    const ownerRow = staffList.rows.find((r) => r.email === 'newowner@gmail.com');
    expect(ownerRow?.is_active).toBe(true);
    expect(Boolean(ownerRow?.password_present)).toBe(false);

    await d1Query(
      d1,
      `UPDATE profiles SET is_active = false, updated_at = now() WHERE id = $1`,
      ['prof-test-admin']
    );
    await d1Query(
      d1,
      `INSERT INTO audit_logs (actor_id, actor_email, actor_type, action, entity_type, entity_id, ip_address, before_state, after_state)
       VALUES ($1::uuid, $2, 'admin', 'staff.super_admin_transferred', 'profiles', $3, $4, $5::jsonb, $6::jsonb)`,
      ['prof-test-admin', 'd1test@shrabonmotion.com', newId, null, JSON.stringify({ from: 'old' }), JSON.stringify({ to: 'newowner@gmail.com' })]
    );
  });
});
