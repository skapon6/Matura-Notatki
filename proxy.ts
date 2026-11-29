// proxy.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // Logika trybu konserwacji (nagłówki bezpieczeństwa i CSP są scentralizowane w next.config.ts)
  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE_MODE === 'true';
  const url = request.nextUrl.clone();

  const isStaticAsset =
    url.pathname.startsWith('/_next') ||
    url.pathname.startsWith('/static') ||
    url.pathname.includes('.') ||
    url.pathname === '/maintenance';

  const isWebhookApi = url.pathname.startsWith('/api/webhook') || url.pathname.startsWith('/api/payment');

  if (isMaintenanceMode && !isStaticAsset && !isWebhookApi) {
    url.pathname = '/maintenance';
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};