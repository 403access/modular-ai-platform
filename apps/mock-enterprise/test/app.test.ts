import { describe, expect, test } from 'bun:test';
import { createMockEnterpriseApp } from '../src/app';

describe('mock-enterprise', () => {
  const app = createMockEnterpriseApp({ version: '0.1.0' });

  test('serves health and DocuWare logon/list/content/permissions with auth', async () => {
    expect(await (await app.request('/healthz')).json()).toMatchObject({
      status: 'ok',
      service: 'mock-enterprise',
    });
    const badLogon = await app.request('/DocuWare/Platform/Account/LogOn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ UserName: 'demo', Password: 'wrong' }),
    });
    expect(badLogon.status).toBe(401);
    const logon = await app.request('/DocuWare/Platform/Account/LogOn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ UserName: 'demo', Password: 'demo' }),
    });
    const token = ((await logon.json()) as { Token: string }).Token;
    const auth = { Authorization: `Bearer ${token}` };
    expect((await app.request('/DocuWare/Platform/FileCabinets')).status).toBe(401);
    const cabinets = await (
      await app.request('/DocuWare/Platform/FileCabinets', { headers: auth })
    ).json();
    expect(cabinets).toMatchObject({ FileCabinets: [{ Id: 'contracts' }] });
    const docs = (await (
      await app.request('/DocuWare/Platform/FileCabinets/contracts/Documents?$top=1', {
        headers: auth,
      })
    ).json()) as { Documents: Array<{ Id: string }>; HasMore: boolean };
    expect(docs.Documents).toHaveLength(1);
    expect(docs.HasMore).toBe(true);
    const content = await app.request(
      '/DocuWare/Platform/FileCabinets/contracts/Documents/dw-1/Content',
      { headers: auth },
    );
    expect(await content.text()).toContain('Haftung');
    const permissions = await (
      await app.request('/DocuWare/Platform/FileCabinets/contracts/Documents/dw-1/Permissions', {
        headers: auth,
      })
    ).json();
    expect(permissions).toMatchObject({
      Permissions: expect.arrayContaining([expect.objectContaining({ PrincipalId: 'legal' })]),
    });
  });

  test('serves WebDAV PROPFIND, HEAD with ACL headers and GET content', async () => {
    const propfind = await app.request('/dav/', { method: 'PROPFIND', headers: { Depth: '1' } });
    expect(propfind.status).toBe(207);
    expect(await propfind.text()).toContain('/dav/vertrag.txt');
    const head = await app.request('/dav/vertrag.txt', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('x-webdav-allowed-principals')).toBe('group:legal');
    const get = await app.request('/dav/vertrag.txt');
    expect(await get.text()).toContain('Haftung');
  });
});
