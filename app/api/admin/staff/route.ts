import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { apiError } from '@/lib/http/api';
import { readLimitedBody } from '@/lib/http/body';
import { entityIdSchema } from '@/lib/validation/ids';
import {
  createStaffAccount,
  listStaffAndRoles,
  updateStaffAccount,
} from '@/modules/staff/service';

const staffSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional(),
  roleId: entityIdSchema,
  password: z.string().min(10).max(1024).optional().or(z.literal('')),
});

async function getClientIp(req: NextRequest): Promise<string | null> {
  const edgeIp = (await getCloudflareD1Binding()) ? req.headers.get('cf-connecting-ip') : null;
  return edgeIp && isIP(edgeIp) ? edgeIp : null;
}

export async function GET() {
  try {
    await requireAdminSession('staff.manage');
    const data = await listStaffAndRoles();
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, no-store, no-cache, must-revalidate' },
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('staff.manage');
    const bytes = await readLimitedBody(req, 16 * 1024);
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = staffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid staff input' },
        { status: 400 }
      );
    }

    const ipAddress = await getClientIp(req);
    const res = await createStaffAccount({
      actor: session,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      roleId: parsed.data.roleId,
      password: parsed.data.password || undefined,
      ipAddress,
    });
    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminSession('staff.manage');
    const bytes = await readLimitedBody(req, 16 * 1024);
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = z
      .object({
        id: entityIdSchema,
        is_active: z.boolean().optional(),
        role_id: entityIdSchema.optional(),
      })
      .strict()
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid staff ID and update payload required.' }, { status: 400 });
    }

    const ipAddress = await getClientIp(req);
    const res = await updateStaffAccount({
      actor: session,
      targetId: parsed.data.id,
      isActive: parsed.data.is_active,
      roleId: parsed.data.role_id,
      ipAddress,
    });
    return NextResponse.json(res);
  } catch (err) {
    return apiError(err);
  }
}
