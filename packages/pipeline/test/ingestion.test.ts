import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  createCachedEmbedder,
  DEFAULT_PIPELINE_SPEC,
  detectDocType,
  detectLanguage,
  dryRunPipeline,
  type EmbeddingCacheStore,
  type EmbeddingGateway,
  extractDates,
  type IngestionInput,
  ParserError,
  runIngestionPipeline,
} from '../src/ingestion';

const encoder = new TextEncoder();

function input(overrides: Partial<IngestionInput> & { content: Uint8Array }): IngestionInput {
  return {
    tenantId: 'tenant-1',
    sourceId: 'source-1',
    externalId: 'doc-1',
    canonicalUri: 'web://example.test/doc-1',
    title: 'Rahmenvertrag 2026',
    mimeType: 'text/html',
    sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

const fakeEmbedder: EmbeddingGateway = {
  async embed({ input: texts }) {
    return {
      embeddings: texts.map((text, index) =>
        Array.from({ length: 8 }, (_, dim) =>
          Number(((text.length + index + dim) / 100).toFixed(3)),
        ),
      ),
    };
  },
};

describe('pipeline parsing, enrichment and chunking (golden files)', () => {
  test('parses HTML with headings, paragraphs, lists and tables; detects language/type/dates', async () => {
    const html = `<!doctype html><html><head><title>Rahmenvertrag 2026</title><script>ignore()</script></head><body>
      <h1>Rahmenvertrag 2026</h1>
      <p>Die Haftung ist auf zwölf Monatsentgelte begrenzt. Der Vertrag läuft bis 31.12.2027.</p>
      <h2>2. Zahlungsbedingungen</h2>
      <p>Das Zahlungsziel beträgt 30 Tage netto ab Rechnungseingang.</p>
      <table><tr><th>Frist</th><th>Betrag</th></tr><tr><td>30 Tage</td><td>5.000 EUR</td></tr></table>
      <ul><li>Kündigung drei Monate vor Ablauf.</li></ul>
    </body></html>`;
    const dry = await dryRunPipeline(input({ content: encoder.encode(html) }));
    expect(dry.document.metadata).toMatchObject({
      title: 'Rahmenvertrag 2026',
      language: 'de',
      docType: 'contract',
    });
    expect(dry.document.metadata.dates).toEqual(['2027-12-31']);
    expect(dry.document.pages[0]?.blocks[0]).toEqual({
      type: 'heading',
      text: 'Rahmenvertrag 2026',
      level: 1,
    });
    expect(dry.chunks.length).toBeGreaterThanOrEqual(2);
    expect(dry.chunks.some((chunk) => chunk.sectionPath === '2. Zahlungsbedingungen')).toBe(true);
    expect(dry.chunks.some((chunk) => chunk.text.includes('30 Tage | 5.000 EUR'))).toBe(true);
    expect(
      dry.chunks.every((chunk) => chunk.tokenCount > 0 && chunk.chunkId.startsWith('chk_')),
    ).toBe(true);
  });

  test('extracts text and page numbers from a real PDF', async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const page1 = pdf.addPage([595, 842]);
    page1.drawText('Rahmenvertrag Seite eins: Haftung begrenzt auf zwoelf Monatsentgelte.', {
      x: 40,
      y: 780,
      size: 12,
      font,
    });
    const page2 = pdf.addPage([595, 842]);
    page2.drawText('Anlage zwei: Zahlungsziel 30 Tage netto.', { x: 40, y: 780, size: 12, font });
    const bytes = await pdf.save();
    const dry = await dryRunPipeline(
      input({ content: bytes, title: 'vertrag.pdf', mimeType: 'application/pdf' }),
    );
    expect(dry.parser.name).toBe('unpdf');
    expect(dry.document.pages).toHaveLength(2);
    expect(dry.chunks.some((chunk) => chunk.pageFrom === 1)).toBe(true);
    expect(dry.chunks.some((chunk) => chunk.pageFrom === 2)).toBe(true);
    expect(dry.chunks.map((chunk) => chunk.text).join(' ')).toContain('Zahlungsziel 30 Tage');
  });

  test('supports plain text, CSV tables, DOCX fallback errors and empty-document parser errors', async () => {
    const textDry = await dryRunPipeline(
      input({
        content: encoder.encode('# Notiz\n\nDie Rechnung ist am 15.03.2027 fällig.'),
        mimeType: 'text/markdown',
        title: 'Rechnung',
      }),
    );
    expect(textDry.document.metadata).toMatchObject({ docType: 'invoice', language: 'de' });
    expect(textDry.chunks[0]?.sectionPath).toBe('Notiz');

    const csvDry = await dryRunPipeline(
      input({
        content: encoder.encode('Lieferant;Betrag\nBeispiel GmbH;5000\n'),
        mimeType: 'text/csv',
        title: 'rechnungen.csv',
      }),
    );
    expect(csvDry.chunks[0]?.text).toContain('Lieferant | Betrag');

    await expect(
      dryRunPipeline(input({ content: encoder.encode(''), mimeType: 'text/html' })),
    ).rejects.toBeInstanceOf(ParserError);
    await expect(
      dryRunPipeline(
        input({
          content: encoder.encode('kein pdf'),
          mimeType: 'application/pdf',
          title: 'kaputt.pdf',
        }),
      ),
    ).rejects.toMatchObject({ code: 'pdf_parse_failed' });
  });

  test('creates deterministic chunk IDs and stable reruns; changed content yields new IDs', async () => {
    const html = '<html><body><h1>Vertrag</h1><p>Die Haftung ist begrenzt.</p></body></html>';
    const first = await runIngestionPipeline(input({ content: encoder.encode(html) }), {
      embedder: fakeEmbedder,
      spec: DEFAULT_PIPELINE_SPEC,
    });
    const second = await runIngestionPipeline(input({ content: encoder.encode(html) }), {
      embedder: fakeEmbedder,
    });
    expect(second.chunks.map((chunk) => chunk.chunkId)).toEqual(
      first.chunks.map((chunk) => chunk.chunkId),
    );
    expect(first.contentHash).toBe(second.contentHash);
    expect(first.chunks.every((chunk) => chunk.embedding.length === 8)).toBe(true);

    const changed = await runIngestionPipeline(
      input({ content: encoder.encode(`${html}<!-- geändert -->`) }),
      {
        embedder: fakeEmbedder,
      },
    );
    expect(changed.chunks[0]?.chunkId).not.toBe(first.chunks[0]?.chunkId);
  });

  test('splits long documents according to max_tokens/overlap and validates embedder errors', async () => {
    const paragraphs = Array.from(
      { length: 12 },
      (_, index) =>
        `<p>Satz ${index} über Haftung und Zahlungsbedingungen im Vertrag. ${'Text '.repeat(40)}</p>`,
    ).join('');
    const dry = await dryRunPipeline(
      input({ content: encoder.encode(`<html><body>${paragraphs}</body></html>`) }),
    );
    expect(dry.chunks.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...dry.chunks.map((chunk) => chunk.tokenCount))).toBeLessThanOrEqual(900);
    await expect(
      runIngestionPipeline(input({ content: encoder.encode('<p>Kurz</p>') }), {
        embedder: {
          async embed() {
            return { embeddings: [] };
          },
        },
      }),
    ).rejects.toThrow('embedding count mismatch');
  });

  test('language/type/date helpers cover English, French and unknown text', () => {
    expect(detectLanguage('The contract and the invoice are in the folder for the team.')).toBe(
      'en',
    );
    expect(detectLanguage('Le contrat est dans le dossier pour les clients avec une limite.')).toBe(
      'fr',
    );
    expect(detectLanguage('Kurztext')).toBe('unknown');
    expect(detectDocType('Notiz', 'Ein interner Vermerk')).toBe('note');
    expect(extractDates('Frist: 01.02.2027 und 2027-03-15')).toEqual(['2027-02-01', '2027-03-15']);
  });
});

describe('pipeline golden files, cached embedder and CLI', () => {
  const goldenDir = join(import.meta.dir, 'golden');

  test('HTML golden file matches expected parser metadata, sections and chunks', async () => {
    const html = readFileSync(join(goldenDir, 'contract.html'));
    const expected = JSON.parse(
      readFileSync(join(goldenDir, 'expected-contract.json'), 'utf8'),
    ) as {
      parser: string;
      metadata: Record<string, unknown>;
      sections: string[];
      mustContain: string[];
    };
    const dry = await dryRunPipeline(
      input({ content: new Uint8Array(html), mimeType: 'text/html', title: 'contract.html' }),
    );
    expect(dry.parser.name).toBe(expected.parser);
    expect(dry.document.metadata).toMatchObject(expected.metadata);
    expect(dry.chunks.map((chunk) => chunk.sectionPath)).toEqual(
      expect.arrayContaining(expected.sections),
    );
    const joined = dry.chunks.map((chunk) => chunk.text).join('\n');
    for (const needle of expected.mustContain) expect(joined).toContain(needle);
  });

  test('CSV, XLSX, DOCX and PDF golden files are parsed with page/table metadata', async () => {
    const expectedTable = JSON.parse(
      readFileSync(join(goldenDir, 'expected-table.json'), 'utf8'),
    ) as { parser: string; docType: string; mustContain: string[] };
    const csvDry = await dryRunPipeline(
      input({
        content: new Uint8Array(readFileSync(join(goldenDir, 'table.csv'))),
        mimeType: 'text/csv',
        title: 'table.csv',
      }),
    );
    expect(csvDry.parser.name).toBe(expectedTable.parser);
    expect(csvDry.document.metadata).toMatchObject({ docType: expectedTable.docType });
    for (const needle of expectedTable.mustContain) {
      expect(csvDry.chunks.map((chunk) => chunk.text).join('\n')).toContain(needle);
    }

    const xlsxDry = await dryRunPipeline(
      input({
        content: new Uint8Array(readFileSync(join(goldenDir, 'sample.xlsx'))),
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        title: 'sample.xlsx',
      }),
    );
    expect(xlsxDry.parser.name).toBe('xlsx');
    expect(xlsxDry.chunks.some((chunk) => chunk.text.includes('Rechnungen'))).toBe(true);
    expect(xlsxDry.chunks.some((chunk) => chunk.text.includes('Beispiel GmbH'))).toBe(true);

    const docxDry = await dryRunPipeline(
      input({
        content: new Uint8Array(readFileSync(join(goldenDir, 'sample.docx'))),
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        title: 'sample.docx',
      }),
    );
    expect(docxDry.parser.name).toBe('mammoth-docx');
    expect(docxDry.chunks.map((chunk) => chunk.text).join(' ')).toContain('zwölf Monatsentgelte');

    const pdfDry = await dryRunPipeline(
      input({
        content: new Uint8Array(readFileSync(join(goldenDir, 'sample.pdf'))),
        mimeType: 'application/pdf',
        title: 'sample.pdf',
      }),
    );
    expect(pdfDry.parser.name).toBe('unpdf');
    expect(pdfDry.document.pages).toHaveLength(2);
    expect(pdfDry.chunks.find((chunk) => chunk.pageFrom === 2)?.text).toContain('Zahlungsziel');
  });

  test('cached embedder skips gateway calls on cache hits and degrades gracefully on cache errors', async () => {
    const values = new Map<string, string>();
    const store: EmbeddingCacheStore = {
      async getMany(keys) {
        return keys.map((key) => values.get(key) ?? null);
      },
      async setMany(entries) {
        for (const entry of entries) values.set(entry.key, entry.value);
      },
    };
    let calls = 0;
    const gateway: EmbeddingGateway = {
      async embed({ input: texts }) {
        calls += 1;
        return {
          embeddings: texts.map((text, index) => [text.length + index, 1, 2]),
        };
      },
    };
    const cached = createCachedEmbedder(gateway, store, { model: 'mock-embed' });
    const first = await cached.embed({ input: ['Haftung', 'Vertrag'], model: 'mock-embed' });
    const second = await cached.embed({ input: ['Haftung', 'Vertrag'], model: 'mock-embed' });
    expect(calls).toBe(1);
    expect(second.embeddings).toEqual(first.embeddings);
    expect(cached.stats()).toMatchObject({ hits: 2, misses: 2, embedded: 2 });
    const partial = await cached.embed({ input: ['Haftung', 'Neu'], model: 'mock-embed' });
    expect(partial.embeddings).toHaveLength(2);
    expect(calls).toBe(2);

    const brokenStore: EmbeddingCacheStore = {
      async getMany() {
        throw new Error('redis down');
      },
      async setMany() {
        throw new Error('redis down');
      },
    };
    const fallback = createCachedEmbedder(gateway, brokenStore, { model: 'mock-embed' });
    const fallbackResult = await fallback.embed({ input: ['Haftung'] });
    expect(fallbackResult.embeddings).toHaveLength(1);
  });

  test('dry-run CLI emits chunks with page/section/token info as JSON', () => {
    const proc = Bun.spawnSync(
      ['bun', 'run', 'src/cli.ts', '--file', 'test/golden/contract.html'],
      { cwd: join(import.meta.dir, '..') },
    );
    expect(proc.exitCode).toBe(0);
    const output = JSON.parse(proc.stdout.toString()) as {
      documents: Array<{
        parser: string;
        tokenCount: number;
        chunks: Array<{ pageFrom: number; sectionPath: string | null; tokenCount: number }>;
        error: string | null;
      }>;
      tokenCount: number;
    };
    expect(output.documents[0]).toMatchObject({ parser: 'linkedom-html', error: null });
    expect(output.documents[0]?.chunks[0]).toMatchObject({
      pageFrom: 1,
      sectionPath: 'Rahmenvertrag 2026',
    });
    expect(output.documents[0]?.chunks[0]?.tokenCount).toBeGreaterThan(0);
    expect(output.tokenCount).toBeGreaterThan(0);
  });
});
