import { ImageResponse } from 'next/og';
import { brandIconElement } from '@/lib/brandIcon';

export const dynamic = 'force-static';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon(): ImageResponse {
  return new ImageResponse(brandIconElement(180), size);
}
