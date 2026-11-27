import { ImageResponse } from 'next/og';
import { brandIconElement } from '@/lib/brandIcon';

const SIZES = [192, 512] as const;

export const dynamic = 'force-static';

export function generateStaticParams(): { size: string }[] {
  return SIZES.map((s) => ({ size: String(s) }));
}

/** PNG icons for the PWA manifest (installability needs 192 and 512). */
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }): Promise<Response> {
  const { size } = await ctx.params;
  const n = Number(size);
  if (!SIZES.includes(n as (typeof SIZES)[number])) return new Response('Not found', { status: 404 });
  return new ImageResponse(brandIconElement(n), { width: n, height: n });
}
