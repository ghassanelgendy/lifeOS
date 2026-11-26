import type { UploadPlan } from './upload.ts';

/** The part of aws4fetch's AwsClient used here. */
interface Signer {
  sign(url: string, init: Record<string, unknown>): Promise<{ url: string }>;
}

/**
 * A five-minute upload link. The type and size are part of the signature,
 * so the link cannot be reused for a different or larger file.
 */
export async function presignPut(aws: Signer, bucketUrl: string, plan: UploadPlan): Promise<string> {
  const url = new URL(`${bucketUrl}/${plan.key}`);
  url.searchParams.set('X-Amz-Expires', '300');
  const signed = await aws.sign(url.toString(), {
    method: 'PUT',
    headers: { 'Content-Type': plan.contentType, 'Content-Length': String(plan.size) },
    aws: { signQuery: true, allHeaders: true },
  });
  return signed.url;
}
