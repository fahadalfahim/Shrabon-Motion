import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { apiError } from '@/lib/http/api';
import { dbQuery } from '@/lib/db/postgres';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const privateDocument = id.startsWith('document-') || id.endsWith('.pdf');
    const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'attachment' };
    if (privateDocument) {
      await requireAdminSession('vehicles.read');
      if (!/^(?:document-)?[a-f0-9-]{36}\.(?:jpg|png|webp|pdf)$/.test(id)) {
        return NextResponse.json({ error: 'File not found.' }, { status: 404 });
      }
      if (id.startsWith('document-')) {
        const storage = createSupabaseAdminClient();
        if (storage) {
          const { data } = await storage.storage.from('vehicle-documents').download(`documents/${id}`);
          if (!data) return NextResponse.json({ error: 'File not found.' }, { status: 404 });
          return new Response(data, { headers: privateHeaders });
        }
        if (process.env.NODE_ENV !== 'production' && !(await getCloudflareD1Binding())) {
          const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), '.shrabon-dev', 'private-documents');
          const bytes = await fs.readFile(path.join(dir, id)).catch(() => null);
          if (!bytes) return NextResponse.json({ error: 'File not found.' }, { status: 404 });
          return new NextResponse(bytes, { headers: privateHeaders });
        }
      }
    }
    const res = await dbQuery<{ content_type: string; data_base64: string }>(
      `SELECT content_type, data_base64 FROM media_assets WHERE id = $1 LIMIT 1`,
      [id]
    );
    const asset = res.rows[0];
    if (!asset) {
      return NextResponse.json({ error: 'Media asset not found' }, { status: 404 });
    }
    const bytes = Buffer.from(asset.data_base64, 'base64');
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': asset.content_type,
        ...(privateDocument ? privateHeaders : { 'Cache-Control': 'public, max-age=31536000, immutable' }),
      },
    });
  } catch (error) {
    return apiError(error, 500);
  }
}
