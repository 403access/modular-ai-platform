import { GetObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import {
  type ChangeEvent,
  type Connector,
  configValidationResult,
  createPathFilter,
  type DocumentRef,
  type FetchedDocument,
  type SyncContext,
} from '@map/connector-sdk';
import { z } from 'zod';

export const S3ConnectorConfigSchema = z
  .object({
    endpoint: z.string().url().optional(),
    region: z.string().min(1).default('eu-central-1'),
    bucket: z.string().min(3).max(63),
    prefix: z.string().default(''),
    forcePathStyle: z.boolean().default(true),
    accessKeyIdSecretRef: z.string().min(1).optional(),
    secretAccessKeySecretRef: z.string().min(1).optional(),
    sessionTokenSecretRef: z.string().min(1).optional(),
    include: z.array(z.string()).default([]),
    exclude: z.array(z.string()).default([]),
    maxObjectSizeBytes: z
      .number()
      .int()
      .min(1)
      .max(2 * 1024 * 1024 * 1024)
      .default(100 * 1024 * 1024),
    /** Optionales Prefix-ACL-Mapping: Schlüssel mit diesen Präfixen sind „public“ (everyone). */
    publicPrefixes: z.array(z.string().min(1)).default([]),
    /** Erlaubte Principals für nicht-öffentliche Objekte; leer ⇒ acl_status=partial (fail-closed). */
    defaultPrincipalRefs: z.array(z.string().min(1)).default([]),
  })
  .strict();

export type S3ConnectorConfig = z.infer<typeof S3ConnectorConfigSchema>;
export type S3ConnectorConfigInput = z.input<typeof S3ConnectorConfigSchema>;

type S3ObjectEntry = {
  etag: string;
  lastModified: string;
  size: number;
  contentType?: string;
};

type S3Cursor = { v: 1; objects: Record<string, S3ObjectEntry> };

export type S3Command = { readonly input: Record<string, unknown> };
export type S3ClientLike = { send(command: S3Command): Promise<unknown> };

type ListObjectsResponse = {
  Contents?: Array<{
    Key?: string;
    ETag?: string;
    LastModified?: Date | string;
    Size?: number;
  }>;
  IsTruncated?: boolean;
  NextContinuationToken?: string;
};

type GetObjectResponse = {
  Body?:
    | { transformToByteArray?: () => Promise<Uint8Array> }
    | Uint8Array
    | ReadableStream<Uint8Array>;
  ContentType?: string;
  ContentLength?: number;
  ETag?: string;
  Metadata?: Record<string, string>;
};

function parseCursor(raw: string | null): S3Cursor {
  if (raw === null) return { v: 1, objects: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<S3Cursor>;
    if (parsed.v !== 1 || typeof parsed.objects !== 'object' || parsed.objects === null) {
      return { v: 1, objects: {} };
    }
    return { v: 1, objects: parsed.objects };
  } catch {
    return { v: 1, objects: {} };
  }
}

function stripQuotes(value: string | undefined): string {
  return (value ?? '').replace(/^"|"$/g, '');
}

function mimeFromKey(key: string): string {
  const extension = key.toLowerCase().split('.').pop() ?? '';
  switch (extension) {
    case 'pdf':
      return 'application/pdf';
    case 'md':
      return 'text/markdown';
    case 'txt':
      return 'text/plain';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'json':
      return 'application/json';
    case 'csv':
      return 'text/csv';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    default:
      return 'application/octet-stream';
  }
}

function keyFromRef(ref: DocumentRef, bucket: string): string {
  const fromMeta = ref.metadata?.key;
  if (typeof fromMeta === 'string' && fromMeta !== '') return fromMeta;
  const prefix = `s3://${bucket}/`;
  return ref.externalId.startsWith(prefix) ? ref.externalId.slice(prefix.length) : ref.externalId;
}

async function toBytes(body: GetObjectResponse['Body']): Promise<Uint8Array> {
  if (body === undefined) return new Uint8Array();
  if (body instanceof Uint8Array) return body;
  if (typeof body === 'object' && body !== null && 'transformToByteArray' in body) {
    const transformer = (body as { transformToByteArray?: () => Promise<Uint8Array> })
      .transformToByteArray;
    if (typeof transformer === 'function') return transformer.call(body);
  }
  return new Uint8Array(await new Response(body as ReadableStream<Uint8Array>).arrayBuffer());
}

export type S3ConnectorOptions = {
  client?: S3ClientLike;
};

async function resolveClient(
  connectorOptions: S3ConnectorOptions,
  ctx: SyncContext,
  config: S3ConnectorConfig,
): Promise<S3ClientLike> {
  if (connectorOptions.client !== undefined) return connectorOptions.client;

  const accessKeyId =
    config.accessKeyIdSecretRef === undefined
      ? 'anonymous'
      : await ctx.resolveSecret(config.accessKeyIdSecretRef);
  const secretAccessKey =
    config.secretAccessKeySecretRef === undefined
      ? 'anonymous'
      : await ctx.resolveSecret(config.secretAccessKeySecretRef);
  const sessionToken =
    config.sessionTokenSecretRef === undefined
      ? undefined
      : await ctx.resolveSecret(config.sessionTokenSecretRef);

  return new S3Client({
    region: config.region,
    ...(config.endpoint === undefined ? {} : { endpoint: config.endpoint }),
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(sessionToken === undefined ? {} : { sessionToken }),
    },
  }) as unknown as S3ClientLike;
}

export function createS3Connector(options: S3ConnectorOptions = {}): Connector {
  return {
    connectorType: 's3',
    displayName: 'S3-kompatibler Objektspeicher',
    configSchema: S3ConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(S3ConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = S3ConnectorConfigSchema.parse(config);
      const issues: string[] = [];
      const hasAccessKey = parsed.accessKeyIdSecretRef !== undefined;
      const hasSecretKey = parsed.secretAccessKeySecretRef !== undefined;
      if (hasAccessKey !== hasSecretKey) {
        issues.push(
          'accessKeyIdSecretRef and secretAccessKeySecretRef must be configured together',
        );
      }
      return issues.length === 0 ? { ok: true, issues: [] } : { ok: false, issues };
    },

    async healthcheck(ctx) {
      const parsed = S3ConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success) {
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      }
      try {
        const client = await resolveClient(options, ctx, parsed.data);
        await client.send(
          new ListObjectsV2Command({
            Bucket: parsed.data.bucket,
            Prefix: parsed.data.prefix,
            MaxKeys: 1,
          }) as unknown as S3Command,
        );
        return { ok: true, detail: `Bucket ${parsed.data.bucket} reachable` };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = S3ConnectorConfigSchema.parse(ctx.config);
      yield {
        externalId: `s3://${config.bucket}/${config.prefix}`,
        name: `${config.bucket}/${config.prefix}`,
        kind: 'bucket' as const,
      };
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = S3ConnectorConfigSchema.parse(ctx.config);
      const client = await resolveClient(options, ctx, config);
      const previous = parseCursor(rawCursor);
      const nextObjects: Record<string, S3ObjectEntry> = { ...previous.objects };
      const seen = new Set<string>();
      const pathFilter = createPathFilter({ include: config.include, exclude: config.exclude });
      const listed: Array<{
        key: string;
        etag: string;
        lastModified: string;
        size: number;
        contentType?: string;
      }> = [];

      let continuationToken: string | undefined;
      do {
        const response = (await client.send(
          new ListObjectsV2Command({
            Bucket: config.bucket,
            Prefix: config.prefix,
            ...(continuationToken === undefined ? {} : { ContinuationToken: continuationToken }),
            MaxKeys: 1000,
          }) as unknown as S3Command,
        )) as ListObjectsResponse;
        for (const item of response.Contents ?? []) {
          if (item.Key === undefined || item.Key.endsWith('/')) continue;
          listed.push({
            key: item.Key,
            etag: stripQuotes(item.ETag),
            lastModified:
              item.LastModified instanceof Date
                ? item.LastModified.toISOString()
                : new Date(item.LastModified ?? Date.now()).toISOString(),
            size: item.Size ?? 0,
          });
        }
        continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
      } while (continuationToken !== undefined);

      for (const object of listed) {
        if (!pathFilter(object.key)) continue;
        if (object.size > config.maxObjectSizeBytes) {
          seen.add(object.key);
          delete nextObjects[object.key];
          yield {
            type: 'skipped',
            externalId: `s3://${config.bucket}/${object.key}`,
            reason: `object_too_large:${object.size}`,
          };
          continue;
        }
        seen.add(object.key);
        const old = previous.objects[object.key];
        const unchanged =
          old !== undefined &&
          old.etag === object.etag &&
          old.size === object.size &&
          old.lastModified === object.lastModified;
        const entry: S3ObjectEntry = {
          etag: object.etag,
          lastModified: object.lastModified,
          size: object.size,
        };
        nextObjects[object.key] = entry;
        if (!unchanged) {
          const uri = `s3://${config.bucket}/${object.key}`;
          yield {
            type: 'upsert',
            ref: {
              externalId: uri,
              canonicalUri: uri,
              title: object.key.split('/').pop() ?? object.key,
              mimeType: mimeFromKey(object.key),
              sourceModifiedAt: object.lastModified,
              sizeBytes: object.size,
              contentHash: object.etag,
              etag: object.etag,
              metadata: { bucket: config.bucket, key: object.key },
            },
          };
        }
      }

      for (const previousKey of Object.keys(previous.objects)) {
        if (!seen.has(previousKey)) {
          delete nextObjects[previousKey];
          yield { type: 'deleted', externalId: `s3://${config.bucket}/${previousKey}` };
        }
      }

      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, objects: nextObjects } satisfies S3Cursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = S3ConnectorConfigSchema.parse(ctx.config);
      const client = await resolveClient(options, ctx, config);
      const key = keyFromRef(ref, config.bucket);
      const response = (await client.send(
        new GetObjectCommand({ Bucket: config.bucket, Key: key }) as unknown as S3Command,
      )) as GetObjectResponse;
      const bytes = await toBytes(response.Body);
      if (bytes.byteLength > config.maxObjectSizeBytes) {
        throw new Error(`Object ${key} exceeds maxObjectSizeBytes`);
      }
      if (bytes.byteLength === 0) {
        throw new Error(`Object ${key} is empty`);
      }
      return {
        ...ref,
        externalId: `s3://${config.bucket}/${key}`,
        canonicalUri: `s3://${config.bucket}/${key}`,
        mimeType: response.ContentType ?? ref.mimeType ?? mimeFromKey(key),
        sizeBytes: bytes.byteLength,
        etag: stripQuotes(response.ETag) || ref.etag,
        content: bytes,
      };
    },

    async fetchAcl(ctx, ref) {
      const config = S3ConnectorConfigSchema.parse(ctx.config);
      const key = keyFromRef(ref, config.bucket);
      const syncedAt = new Date().toISOString();
      const isPublic = config.publicPrefixes.some((prefix) => key.startsWith(prefix));
      if (isPublic) {
        return {
          status: 'valid',
          entries: [{ principalRef: 'everyone', effect: 'allow', resolved: true }],
          sourceAclVersion: 's3-prefix-acl:v1:public',
          syncedAt,
        };
      }
      if (config.defaultPrincipalRefs.length > 0) {
        return {
          status: 'valid',
          entries: config.defaultPrincipalRefs.map((principalRef) => ({
            principalRef,
            effect: 'allow' as const,
            resolved: true,
          })),
          sourceAclVersion: 's3-prefix-acl:v1:internal',
          syncedAt,
        };
      }
      // Kein Prefix-Mapping und keine Default-Prinzipals ⇒ fail-closed.
      return {
        status: 'partial',
        entries: [],
        sourceAclVersion: 's3-prefix-acl:v1:unmapped',
        syncedAt,
      };
    },
  };
}
