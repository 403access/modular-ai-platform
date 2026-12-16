import { appVersion } from '@map/core';
import { Hono } from 'hono';

const DOCUWARE_TOKEN = 'mock-docuware-token';

const DOCUWARE_DOCS = [
  {
    id: 'dw-1',
    title: 'Rahmenvertrag 2026',
    filename: 'rahmenvertrag.txt',
    content:
      'Die Haftung im Rahmenvertrag ist auf zwölf Monatsentgelte begrenzt. Der Rahmenvertrag verlängert sich um zwölf Monate.',
    contentType: 'text/plain',
    modifiedAt: '2026-12-01T10:00:00.000Z',
    etag: 'dw-etag-1',
    fields: [
      { FieldName: 'DocType', Value: 'contract' },
      { FieldName: 'Supplier', Value: 'Beispiel GmbH' },
      { FieldName: 'Invoice No', Value: 'INV-2026-1' },
    ],
    permissions: [
      { PrincipalType: 'Group', PrincipalId: 'legal', Effect: 'Allow' },
      { PrincipalType: 'User', PrincipalId: 'alice', Effect: 'Allow' },
    ],
  },
  {
    id: 'dw-2',
    title: 'Gehaltsliste 2026',
    filename: 'gehaltsliste.txt',
    content:
      'Gehaltsliste 2026: Geschäftsführung und Prokuristen, vertraulich, ausschließlich für HR.',
    contentType: 'text/plain',
    modifiedAt: '2026-12-02T10:00:00.000Z',
    etag: 'dw-etag-2',
    fields: [{ FieldName: 'DocType', Value: 'hr' }],
    permissions: [{ PrincipalType: 'Group', PrincipalId: 'hr', Effect: 'Allow' }],
  },
];

const WEBDAV_FILE = {
  path: '/dav/vertrag.txt',
  content: 'Die Haftung im WebDAV-Vertrag ist auf zwölf Monatsentgelte begrenzt.',
  contentType: 'text/plain',
  etag: 'dav-etag-1',
  lastModified: 'Mon, 01 Dec 2026 10:00:00 GMT',
};

function davFileXml(path: string): string {
  return `<d:response><d:href>${path}</d:href><d:propstat><d:prop><d:resourcetype/><d:getcontentlength>${WEBDAV_FILE.content.length}</d:getcontentlength><d:getcontenttype>${WEBDAV_FILE.contentType}</d:getcontenttype><d:getetag>"${WEBDAV_FILE.etag}"</d:getetag><d:getlastmodified>${WEBDAV_FILE.lastModified}</d:getlastmodified></d:prop></d:propstat></d:response>`;
}

function davCollectionXml(path: string, children: string[]): string {
  return `<d:response><d:href>${path}</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>${children.join('')}`;
}

export function createMockEnterpriseApp(options: { version?: string } = {}) {
  const version = options.version ?? appVersion();
  const app = new Hono();

  app.get('/healthz', (c) =>
    c.json({
      status: 'ok',
      service: 'mock-enterprise',
      version,
      docuwareDocs: DOCUWARE_DOCS.length,
    }),
  );

  app.post('/DocuWare/Platform/Account/LogOn', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { UserName?: string; Password?: string };
    if (body.UserName !== 'demo' || body.Password !== 'demo') {
      return c.json({ Message: 'Invalid credentials' }, 401);
    }
    return c.json({ Token: DOCUWARE_TOKEN, ExpiresIn: 3600 });
  });

  app.use('/DocuWare/Platform/*', async (c, next) => {
    if (c.req.path === '/DocuWare/Platform/Account/LogOn') return next();
    const auth = c.req.header('authorization');
    if (auth !== `Bearer ${DOCUWARE_TOKEN}`) {
      return c.json({ Message: 'Unauthorized' }, 401);
    }
    return next();
  });

  app.get('/DocuWare/Platform/FileCabinets', (c) =>
    c.json({ FileCabinets: [{ Id: 'contracts', Name: 'Verträge' }] }),
  );

  app.get('/DocuWare/Platform/FileCabinets/:cabinet/Documents', (c) => {
    const cabinet = c.req.param('cabinet');
    if (cabinet !== 'contracts') return c.json({ Documents: [], HasMore: false });
    const top = Number(c.req.query('$top') ?? '100');
    const skip = Number(c.req.query('$skip') ?? '0');
    const slice = DOCUWARE_DOCS.slice(skip, skip + top);
    return c.json({
      Documents: slice.map((doc) => ({
        Id: doc.id,
        Title: doc.title,
        FileName: doc.filename,
        ContentType: doc.contentType,
        Size: doc.content.length,
        ModifiedAt: doc.modifiedAt,
        ETag: doc.etag,
        Fields: doc.fields,
      })),
      HasMore: skip + slice.length < DOCUWARE_DOCS.length,
    });
  });

  app.get('/DocuWare/Platform/FileCabinets/:cabinet/Documents/:docId/Content', (c) => {
    const doc = DOCUWARE_DOCS.find((entry) => entry.id === c.req.param('docId'));
    if (doc === undefined) return c.json({ Message: 'Not found' }, 404);
    return new Response(doc.content, { headers: { 'content-type': doc.contentType } });
  });

  app.get('/DocuWare/Platform/FileCabinets/:cabinet/Documents/:docId/Permissions', (c) => {
    const doc = DOCUWARE_DOCS.find((entry) => entry.id === c.req.param('docId'));
    if (doc === undefined) return c.json({ Message: 'Not found' }, 404);
    return c.json({ Permissions: doc.permissions });
  });

  const propfind = (c: {
    req: { path: string; header: (name: string) => string | undefined };
  }): Response => {
    const path = c.req.path;
    const depth = c.req.header('depth') ?? '1';
    const xml =
      path === '/dav' || path === '/dav/'
        ? davCollectionXml('/dav/', depth === '0' ? [] : [davFileXml(WEBDAV_FILE.path)])
        : path === WEBDAV_FILE.path
          ? davFileXml(WEBDAV_FILE.path)
          : null;
    if (xml === null) return new Response('not found', { status: 404 });
    return new Response(
      `<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:">${xml}</d:multistatus>`,
      {
        status: 207,
        headers: { 'content-type': 'application/xml; charset=utf-8' },
      },
    );
  };
  app.on('PROPFIND', '/dav', propfind);
  app.on('PROPFIND', '/dav/*', propfind);

  app.on(
    'HEAD',
    '/dav/vertrag.txt',
    () =>
      new Response(null, {
        status: 200,
        headers: {
          'content-type': WEBDAV_FILE.contentType,
          'content-length': String(WEBDAV_FILE.content.length),
          etag: WEBDAV_FILE.etag,
          'x-webdav-allowed-principals': 'group:legal',
          'x-webdav-acl-version': 'dav-acl-1',
        },
      }),
  );

  app.get(
    '/dav/vertrag.txt',
    () =>
      new Response(WEBDAV_FILE.content, {
        headers: {
          'content-type': WEBDAV_FILE.contentType,
          etag: WEBDAV_FILE.etag,
          'x-webdav-allowed-principals': 'group:legal',
          'x-webdav-acl-version': 'dav-acl-1',
        },
      }),
  );

  app.notFound((c) => c.json({ Message: 'Not found' }, 404));

  return app;
}
