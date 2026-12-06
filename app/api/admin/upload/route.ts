import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { readLimitedBody } from '@/lib/http/body';
import { matchesFileType } from '@/lib/security/file-type';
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
    const body = await readLimitedBody(req, MAX_BYTES + 64 * 1024);
    const formData = await new Response(body, { headers: req.headers }).formData();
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
    if (!matchesFileType(bytes, file.type)) {
      return NextResponse.json({ error: 'The file content does not match its type.' }, { status: 400 });
    }
    const id = crypto.randomUUID();
    const privateDocument = folder === 'documents' || ext === 'pdf';
    const fileName = `${privateDocument ? 'document-' : ''}${id}.${ext}`;
    const objectPath = `${privateDocument ? 'documents' : folder}/${fileName}`;

    // 1. Prefer Supabase Storage if configured
    const supabaseAdmin = createSupabaseAdminClient();
    if (supabaseAdmin) {
      const bucket = privateDocument ? 'vehicle-documents' : 'vehicle-images';
      if (privateDocument) {
        const { data } = await supabaseAdmin.storage.getBucket(bucket);
        if (!data || data.public) return NextResponse.json({ error: 'Private document storage unavailable.' }, { status: 503 });
      }
      const { error } = await supabaseAdmin.storage
        .from(bucket)
        .upload(objectPath, bytes, { contentType: file.type, upsert: false });
      if (error) {
        return NextResponse.json({ error: 'Storage upload failed.' }, { status: 500 });
      }
      if (privateDocument) return NextResponse.json({ url: `/api/media/${fileName}`, storagePath: objectPath }, { status: 201 });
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

    const destDir = privateDocument
      ? path.join(/*turbopackIgnore: true*/ process.cwd(), '.shrabon-dev', 'private-documents')
      : path.join(/*turbopackIgnore: true*/ process.cwd(), 'public', 'uploads', folder);
    fs.mkdirSync(destDir, { recursive: true });
    fs.writeFileSync(path.join(destDir, fileName), bytes);

    return NextResponse.json({ url: privateDocument ? `/api/media/${fileName}` : `/uploads/${folder}/${fileName}`, storagePath: objectPath }, { status: 201 });
  } catch (err) {
    return apiError(err, 500);
  }
}
