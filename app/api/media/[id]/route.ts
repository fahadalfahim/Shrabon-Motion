import { NextRequest, NextResponse } from 'next/server';
import { dbQuery } from '@/lib/db/postgres';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Media lookup failed' }, { status: 500 });
  }
}
