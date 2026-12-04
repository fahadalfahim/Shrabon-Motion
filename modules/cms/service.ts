import { dbQuery } from '@/lib/db/postgres';

export async function getAllWebsiteContent() {
  const res = await dbQuery<{
    section_key: string;
    content_en: Record<string, unknown>;
    content_bn: Record<string, unknown>;
    updated_at: string;
  }>(`SELECT section_key, content_en, content_bn, updated_at FROM website_content ORDER BY section_key`);

  const map: Record<string, { content_en: Record<string, unknown>; content_bn: Record<string, unknown>; updated_at: string }> = {};
  for (const row of res.rows) {
    map[row.section_key] = {
      content_en: row.content_en,
      content_bn: row.content_bn,
      updated_at: row.updated_at,
    };
  }
  return map;
}

export async function updateWebsiteSection(
  sectionKey: string,
  contentEn: Record<string, unknown>,
  contentBn: Record<string, unknown>,
  actorId: string
) {
  await dbQuery(
    `INSERT INTO website_content (section_key, content_en, content_bn, updated_by)
     VALUES ($1, $2::jsonb, $3::jsonb, $4)
     ON CONFLICT (section_key) DO UPDATE
       SET content_en = EXCLUDED.content_en,
           content_bn = EXCLUDED.content_bn,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()`,
    [sectionKey, JSON.stringify(contentEn), JSON.stringify(contentBn), actorId]
  );

  await dbQuery(
    `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
     VALUES ($1, 'admin', 'cms.section_updated', 'website_content', $2, $3::jsonb)`,
    [actorId, sectionKey, JSON.stringify({ sectionKey })]
  );
}
