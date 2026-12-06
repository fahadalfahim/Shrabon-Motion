import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { hasPermission } from '@/lib/security/permissions';
import { apiError } from '@/lib/http/api';
import { readLimitedBody } from '@/lib/http/body';
import {
  getAllWebsiteContent,
  updateWebsiteSection,
} from '@/modules/cms/service';

const sectionUpdate = z
  .object({
    sectionKey: z.string().trim().min(1).max(120),
    contentEn: z.record(z.string(), z.unknown()),
    contentBn: z.record(z.string(), z.unknown()),
  })
  .strict();

function permissionForSection(key: string) {
  return key === 'booking_settings' || key === 'availability_settings'
    ? 'settings.write'
    : 'cms.write';
}

async function requireEditor() {
  const session = await requireAdminSession();
  if (
    !hasPermission(session, 'cms.write') &&
    !hasPermission(session, 'settings.write')
  ) {
    throw new Error('FORBIDDEN');
  }
  return session;
}

export async function GET() {
  try {
    const session = await requireEditor();
    const sections = await getAllWebsiteContent();
    const content = Object.fromEntries(
      Object.entries(sections).filter(([key]) =>
        hasPermission(session, permissionForSection(key)),
      ),
    );
    return NextResponse.json({ content });
  } catch (err) {
    return apiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireEditor();
    const bytes = await readLimitedBody(req, 256 * 1024);
    const parsed = sectionUpdate.safeParse(
      JSON.parse(new TextDecoder().decode(bytes)),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'A section key and both language objects are required.' },
        { status: 400 },
      );
    }
    const { sectionKey, contentEn, contentBn } = parsed.data;
    if (!hasPermission(session, permissionForSection(sectionKey)))
      throw new Error('FORBIDDEN');
    await updateWebsiteSection(sectionKey, contentEn, contentBn, session.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
