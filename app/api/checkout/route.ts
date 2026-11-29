// app/api/checkout/route.ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { checkRateLimit, getTrustedAppOrigin, isTrustedOrigin } from '@/app/lib/security';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16' as any,
});

// FLAGA BLOKADY PŁATNOŚCI (false = płatności aktywne)
const PAYMENTS_TEMPORARILY_DISABLED = false;

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: 'Niedozwolone źródło żądania.' }, { status: 403 });
  }

  // 1. Bezpieczna blokada na czas prac technicznych
  if (PAYMENTS_TEMPORARILY_DISABLED) {
    return NextResponse.json(
      { error: "Płatności online zostaną uruchomione wkrótce! Trwają ostatnie prace techniczne." },
      { status: 503 }
    );
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value; },
        set(name: string, value: string, options: any) { cookieStore.set({ name, value, ...options }); },
        remove(name: string, options: any) { cookieStore.set({ name, value: '', ...options }); }
      }
    }
  );

  // 2. Bezpiecznie sprawdzamy sesję użytkownika przez getUser()
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Niezalogowany użytkownik' }, { status: 401 });
  }

  const rate = checkRateLimit(`checkout:${user.id}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Zbyt wiele prób płatności. Odczekaj chwilę i spróbuj ponownie.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  try {
    const body = await request.json();
    const { type, tier, pack } = body;

    let lineItems: any[] = [];
    const metadata: Record<string, string> = {
      userId: user.id,
      userEmail: user.email || '',
    };
    let mode: 'payment' | 'subscription' = 'payment';

    // 3. OBSŁUGA JEDNORAZOWYCH PAKIETÓW TOKENÓW
    if (type === 'tokens') {
      mode = 'payment';
      let amountInCents = 0;
      let tokenCount = 0;

      if (pack === 5) {
        amountInCents = 1000; // 10.00 PLN
        tokenCount = 5;
      } else if (pack === 10) {
        amountInCents = 1500; // 15.00 PLN
        tokenCount = 10;
      } else if (pack === 20) {
        amountInCents = 2500; // 25.00 PLN
        tokenCount = 20;
      } else {
        return NextResponse.json({ error: 'Nieprawidłowy rozmiar pakietu' }, { status: 400 });
      }

      lineItems = [
        {
          price_data: {
            currency: 'pln',
            product_data: {
              name: `Pakiet ${tokenCount} Tokenów AI`,
              description: `Jednorazowe doładowanie o ${tokenCount} kredytów do wykorzystania we wszystkich funkcjach AI (asystent rozprawek oraz próbne egzaminy ustne na żywo).`,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        }
      ];

      metadata.purchaseType = 'tokens';
      metadata.tokenAmount = tokenCount.toString();

    } else {
      // 4. KLASYCZNA SUBSKRYPCJA / PAKIET CZASOWY
      mode = 'payment';
      let priceId = '';

      if (tier === 'mini') priceId = process.env.STRIPE_PRICE_MINI!;
      else if (tier === 'medium') priceId = process.env.STRIPE_PRICE_MEDIUM!;
      else if (tier === 'premium') priceId = process.env.STRIPE_PRICE_PREMIUM!;

      if (!priceId) {
        return NextResponse.json({ error: 'Brak konfiguracji Price ID dla wybranego pakietu' }, { status: 400 });
      }

      lineItems = [{ price: priceId, quantity: 1 }];
      metadata.purchaseType = 'subscription';
      metadata.subscriptionTier = tier;
    }

    const appOrigin = getTrustedAppOrigin();

    // Tworzenie sesji płatniczej Stripe Checkout (Automatyczne metody + Prefill Email)
    const checkoutSession = await stripe.checkout.sessions.create({
      customer_email: user.email,
      allow_promotion_codes: true,
      line_items: lineItems,
      mode: mode,
      success_url: `${appOrigin}/?payment=success`,
      cancel_url: `${appOrigin}/`,
      metadata: metadata,
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (err: any) {
    console.error('Błąd tworzenia sesji Checkout:', err);
    return NextResponse.json({ error: 'Nie udało się utworzyć sesji płatności.' }, { status: 500 });
  }
}