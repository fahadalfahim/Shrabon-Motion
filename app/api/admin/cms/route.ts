import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { getAllWebsiteContent, updateWebsiteSection } from '@/modules/cms/service';

export async function GET() {
  try {
    await requireAdminSession();
    const content = await getAllWebsiteContent();
    return NextResponse.json({ content });
  } catch (err) {
    return apiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      sectionKey: string;
      contentEn: Record<string, unknown>;
      contentBn: Record<string, unknown>;
    };
    const requiredPerm =
      body.sectionKey === 'availability_settings' || body.sectionKey === 'booking_settings'
        ? 'settings.write'
        : 'cms.write';
    const session = await requireAdminSession(requiredPerm);

    if (!body.sectionKey) {
      return NextResponse.json({ error: 'sectionKey is required.' }, { status: 400 });
    }
    await updateWebsiteSection(body.sectionKey, body.contentEn || {}, body.contentBn || {}, session.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
