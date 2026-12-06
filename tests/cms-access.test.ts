import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { PUT } from '@/app/api/admin/cms/route';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { updateWebsiteSection } from '@/modules/cms/service';

vi.mock('@/lib/auth/admin-session', () => ({ requireAdminSession: vi.fn() }));
vi.mock('@/modules/cms/service', () => ({ updateWebsiteSection: vi.fn() }));

const editor = {
  id: 'editor',
  email: 'editor@example.test',
  full_name: 'Editor',
  role_slug: 'editor',
  role_name: 'Editor',
  permissions: ['cms.write'],
};
const section = {
  sectionKey: 'hero',
  contentEn: { title: 'Fleet' },
  contentBn: {},
};
function request(body: string) {
  return new NextRequest('https://app.example.test/api/admin/cms', {
    method: 'PUT',
    body,
  });
}

describe('CMS section updates', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requireAdminSession).mockResolvedValue(editor);
  });

  it('checks staff access before reading the body', async () => {
    vi.mocked(requireAdminSession).mockRejectedValueOnce(
      new Error('UNAUTHORIZED'),
    );
    const req = request('invalid json');
    expect((await PUT(req)).status).toBe(401);
    expect(req.bodyUsed).toBe(false);
    vi.mocked(requireAdminSession).mockResolvedValueOnce({
      ...editor,
      permissions: [],
    });
    expect((await PUT(req)).status).toBe(403);
    expect(req.bodyUsed).toBe(false);
  });

  it('rejects oversized sections and invalid language objects before saving', async () => {
    expect((await PUT(request('a'.repeat(256 * 1024 + 1)))).status).toBe(413);
    expect(
      (await PUT(request(JSON.stringify({ ...section, contentBn: [] }))))
        .status,
    ).toBe(400);
    expect(updateWebsiteSection).not.toHaveBeenCalled();
  });

  it('checks permission for the selected section before writing', async () => {
    const settings = { ...section, sectionKey: 'booking_settings' };
    expect((await PUT(request(JSON.stringify(settings)))).status).toBe(403);
    expect(updateWebsiteSection).not.toHaveBeenCalled();
    expect((await PUT(request(JSON.stringify(section)))).status).toBe(200);
    expect(updateWebsiteSection).toHaveBeenCalledWith(
      'hero',
      section.contentEn,
      {},
      editor.id,
    );
  });
});
