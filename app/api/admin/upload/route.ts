import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { apiError } from '@/lib/http/api';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const MAX_BYTES = 2 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    await requireAdminSession('vehicles.write');
    const formData = await req.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'vehicles').replace(/[^a-z0-9_-]/gi, '');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
    }
    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json({ error: 'Unsupported file type. Allowed: JPG, PNG, WEBP, PDF.' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File exceeds 2 MB limit.' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const id = crypto.randomUUID();
    const fileName = `${id}.${ext}`;
    const objectPath = `${folder}/${fileName}`;

    // 1. Prefer Supabase Storage if configured
    const supabaseAdmin = createSupabaseAdminClient();
    if (supabaseAdmin) {
      const bucket = folder === 'documents' ? 'vehicle-documents' : 'vehicle-images';
      const { error } = await supabaseAdmin.storage
        .from(bucket)
        .upload(objectPath, bytes, { contentType: file.type, upsert: false });
      if (error) {
        return NextResponse.json({ error: `Storage upload failed: ${error.message}` }, { status: 500 });
      }
      const { data: pub } = supabaseAdmin.storage.from(bucket).getPublicUrl(objectPath);
      return NextResponse.json({ url: pub.publicUrl, storagePath: objectPath }, { status: 201 });
    }

    // 2. On Cloudflare Workers D1: persist safely in media_assets table served at /api/media/[id]
    const d1 = await getCloudflareD1Binding();
    if (d1) {
      await d1
        .prepare(`INSERT INTO media_assets (id, content_type, data_base64) VALUES (?, ?, ?)`)
        .bind(fileName, file.type, bytes.toString('base64'))
        .run();
      return NextResponse.json({ url: `/api/media/${fileName}`, storagePath: objectPath }, { status: 201 });
    }

    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'Cloud storage is not configured for production file uploads.' },
        { status: 503 }
      );
    }

    const destDir = path.join(/*turbopackIgnore: true*/ process.cwd(), 'public', 'uploads', folder);
    fs.mkdirSync(destDir, { recursive: true });
    fs.writeFileSync(path.join(destDir, fileName), bytes);

    return NextResponse.json({ url: `/uploads/${folder}/${fileName}`, storagePath: objectPath }, { status: 201 });
  } catch (err) {
    return apiError(err, 500);
  }
}
