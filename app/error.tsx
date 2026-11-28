'use client';

import type { ReactNode } from 'react';
import { ErrorView } from '@/components/layout/Fallbacks';

/** Route error boundary. Never shows error details to the user. */
export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): ReactNode {
  return <ErrorView reset={reset} />;
}
