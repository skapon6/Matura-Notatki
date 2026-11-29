// app/api/webhook/stripe/route.ts
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { Resend } from 'resend';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16' as any,
});

const resend = new Resend(process.env.RESEND_API_KEY || '');

// Klient Supabase z prawami Service Role do ominięcia barier RLS
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Zabezpieczenie idempotencji w pamięci procesu (uzupełnienie tabeli processed_stripe_events w bazie)
const inMemoryProcessedEvents = new Set<string>();

async function claimStripeEvent(eventId: string): Promise<boolean> {
  if (inMemoryProcessedEvents.has(eventId)) return false;

  try {
    const { error } = await supabase
      .from('processed_stripe_events')
      .insert({ id: eventId });

    if (!error) {
      inMemoryProcessedEvents.add(eventId);
      return true;
    }

    // 23505 = unique_violation -> zdarzenie zostało już przetworzone
    if (error.code === '23505') {
      inMemoryProcessedEvents.add(eventId);
      return false;
    }

    // Jeśli tabela nie istnieje jeszcze w bazie, logujemy ostrzeżenie i polegamy na pamięci procesu
    console.warn('Tabela processed_stripe_events niedostępna (fallback in-memory):', error.code);
    inMemoryProcessedEvents.add(eventId);
    return true;
  } catch (err) {
    console.warn('Błąd sprawdzania idempotencji Stripe (fallback in-memory):', err);
    inMemoryProcessedEvents.add(eventId);
    return true;
  }
}

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return new Response('Brak sygnatury Stripe', { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error(`Błąd weryfikacji webhooka Stripe: ${err.message}`);
    return new Response('Nieprawidłowy podpis webhooka', { status: 400 });
  }

  // Obsługa sfinalizowania płatności
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;

    // 1. Weryfikacja faktycznego opłacenia transakcji (ważne dla asynchronicznych metod płatności)
    if (session.payment_status !== 'paid') {
      console.log(`Pominięto nieopłaconą sesję Stripe ${session.id} (status: ${session.payment_status})`);
      return NextResponse.json({ received: true });
    }

    // 2. Ochrona przed podwójnym naliczeniem (idempotencja po event.id)
    const isNewEvent = await claimStripeEvent(event.id);
    if (!isNewEvent) {
      console.log(`Zduplikowane zdarzenie Stripe ${event.id} — pominięto.`);
      return NextResponse.json({ received: true, duplicate: true });
    }

    const metadata = session.metadata;
    const customerEmail = session.customer_details?.email || metadata?.userEmail;

    // Dane do formalnego potwierdzenia umowy (Wymóg prawny)
    const transactionId = session.id;
    const amountPaid = ((session.amount_total || 0) / 100).toFixed(2);
    const purchaseDate = new Date().toLocaleString('pl-PL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    if (metadata && metadata.userId) {
      const userId = metadata.userId;
      const purchaseType = metadata.purchaseType;

      // 1. OBSŁUGA ZAKUPU JEDNORAZOWYCH TOKENÓW
      if (purchaseType === 'tokens') {
        const tokenAmount = parseInt(metadata.tokenAmount || '0', 10);
        if (!Number.isInteger(tokenAmount) || tokenAmount <= 0 || tokenAmount > 100) {
          console.error(`Nieprawidłowa liczba tokenów w metadanych Stripe: ${metadata.tokenAmount}`);
          return NextResponse.json({ error: 'Nieprawidłowe dane transakcji' }, { status: 400 });
        }

        try {
          // Atomowe dodanie tokenów przez RPC (ochrona przed race condition)
          const { error: rpcError } = await supabase.rpc('increment_credits_dynamic', {
            user_id_param: userId,
            amount_param: tokenAmount,
          });

          if (rpcError) throw rpcError;

          const { data: updatedProfile } = await supabase
            .from('profiles')
            .select('essay_credits')
            .eq('id', userId)
            .single();

          const newCredits = updatedProfile?.essay_credits ?? tokenAmount;

          console.log(`Pomyślnie dodano ${tokenAmount} tokenów dla użytkownika ${userId}`);

          // E-MAIL POTWIERDZAJĄCY DLA KLIENTA (Z KLAUZULĄ PRAWNĄ)
          if (customerEmail) {
            await resend.emails.send({
              from: 'Wiedza Szyta na Miarę <kontakt@wiedzaszytanamiare.pl>',
              to: [customerEmail],
              subject: '🎉 Potwierdzenie zakupu tokenów AI – Wiedza Szyta na Miarę',
              html: `
                <div style="font-family: 'Georgia', serif; padding: 25px; color: #e5e5e5; background-color: #1a1614; border-radius: 12px; max-width: 550px; border: 1px solid #332b27;">
                  <h2 style="color: #c68a4c; border-bottom: 1px solid #332b27; padding-bottom: 12px; font-size: 20px; margin-top: 0;">
                    Dziękujemy za zakup tokenów! ✨
                  </h2>
                  <p style="font-size: 14px; line-height: 1.6; color: #d4c5b9;">
                    Do Twojego konta zostało pomyślnie dodane <strong>${tokenAmount} tokenów AI</strong>.
                  </p>
                  <div style="background: #26201c; padding: 15px; border-radius: 8px; border: 1px solid #3d332d; font-size: 13px; color: #f3ece6; margin: 15px 0;">
                    📊 Aktualny stan Twojego konta: <strong>${newCredits} ocen</strong>.
                  </div>
                  <a href="https://wiedzaszytanamiare.pl/ocenianie-rozprawek" style="display: inline-block; background-color: #c68a4c; color: #1a1614; padding: 12px 22px; text-decoration: none; font-weight: bold; border-radius: 8px; font-size: 13px; margin: 10px 0 20px 0;">
                    Przejdź do Asystenta Rozprawek →
                  </a>

                  <div style="border-top: 1px solid #332b27; padding-top: 15px; font-size: 11px; line-height: 1.5; color: #8c7f76; font-family: sans-serif;">
                    <p style="margin: 4px 0;"><strong style="color: #b5a498;">Potwierdzenie zawarcia umowy o dostarczenie treści cyfrowych:</strong></p>
                    <p style="margin: 4px 0;">• <strong>Przedmiot:</strong> Paczka ${tokenAmount} tokenów AI</p>
                    <p style="margin: 4px 0;">• <strong>Cena:</strong> ${amountPaid} PLN</p>
                    <p style="margin: 4px 0;">• <strong>Data zakupu:</strong> ${purchaseDate}</p>
                    <p style="margin: 4px 0;">• <strong>ID transakcji:</strong> ${transactionId}</p>
                    <p style="margin-top: 10px; font-style: italic;">
                      Zgodnie z wyrażoną przez Ciebie podczas zakupu zgodą na natychmiastowe rozpoczęcie świadczenia usługi cyfrowej oraz przyjęciem do wiadomości informacji o utracie prawa do odstąpienia, informujemy, że stosownie do art. 38 pkt 13 ustawy z dnia 30 maja 2014 r. o prawach konsumenta, prawo do odstąpienia od umowy wygasło z chwilą udostępnienia treści cyfrowej na Twoim koncie.
                    </p>
                  </div>
                </div>
              `,
            }).catch((e) => console.error('Błąd wysyłki e-maila:', e));
          }
        } catch (dbError: any) {
          console.error('Błąd aktualizacji bazy przy tokenach:', dbError.message);
          return NextResponse.json({ error: 'Błąd aktualizacji salda tokenów' }, { status: 500 });
        }

      // 2. OBSŁUGA ZAKUPU PAKIETU / SUBSKRYPCJI
      } else if (purchaseType === 'subscription') {
        const tier = metadata.subscriptionTier || 'premium';

        let daysToAdd = 30;
        let tokenIncrement = 5;

        if (tier === 'mini') {
          daysToAdd = 30;
          tokenIncrement = 5;
        } else if (tier === 'medium') {
          daysToAdd = 90;
          tokenIncrement = 10;
        } else if (tier === 'premium') {
          daysToAdd = 365;
          tokenIncrement = 15;
        }

        try {
          const { data: profile, error: fetchError } = await supabase
            .from('profiles')
            .select('expires_at')
            .eq('id', userId)
            .single();

          if (fetchError) throw fetchError;

          // INTELIGENTNE LICZENIE DATY: Jeśli user ma aktywny pakiet, DODAJEMY dni do aktualnego końca
          const now = new Date();
          let baseDate = now;
          if (profile?.expires_at) {
            const currentExp = new Date(profile.expires_at);
            if (currentExp > now) {
              baseDate = currentExp;
            }
          }

          const newExpirationDate = new Date(baseDate);
          newExpirationDate.setDate(newExpirationDate.getDate() + daysToAdd);

          const { error: subUpdateError } = await supabase
            .from('profiles')
            .update({
              subscription_status: tier,
              expires_at: newExpirationDate.toISOString(),
            })
            .eq('id', userId);

          if (subUpdateError) throw subUpdateError;

          // Atomowe dopisanie startowych tokenów pakietu
          const { error: creditRpcError } = await supabase.rpc('increment_credits_dynamic', {
            user_id_param: userId,
            amount_param: tokenIncrement,
          });
          if (creditRpcError) throw creditRpcError;

          console.log(`Pomyślnie zaktualizowano subskrypcję ${tier} dla użytkownika ${userId}. Nowa data: ${newExpirationDate.toISOString()}`);

          // E-MAIL POTWIERDZAJĄCY DLA KLIENTA (Z KLAUZULĄ PRAWNĄ)
          if (customerEmail) {
            const tierNames: Record<string, string> = {
              mini: 'Pakiet Mini (30 dni)',
              medium: 'Pakiet Średni (90 dni)',
              premium: 'Pakiet Premium (365 dni / 1 rok)',
            };
            const displayTierName = tierNames[tier] || `Pakiet ${tier.toUpperCase()}`;

            await resend.emails.send({
              from: 'Wiedza Szyta na Miarę <kontakt@wiedzaszytanamiare.pl>',
              to: [customerEmail],
              subject: `🎓 Potwierdzenie zakupu: ${displayTierName} – Wiedza Szyta na Miarę`,
              html: `
                <div style="font-family: 'Georgia', serif; padding: 25px; color: #e5e5e5; background-color: #1a1614; border-radius: 12px; max-width: 550px; border: 1px solid #332b27;">
                  <h2 style="color: #c68a4c; border-bottom: 1px solid #332b27; padding-bottom: 12px; font-size: 20px; margin-top: 0;">
                    Witaj w gronie Maturzystów Premium! 📚
                  </h2>
                  <p style="font-size: 14px; line-height: 1.6; color: #d4c5b9;">
                    Twój <strong>${displayTierName}</strong> został pomyślnie aktywowany.
                  </p>
                  <div style="background: #26201c; padding: 15px; border-radius: 8px; border: 1px solid #3d332d; font-size: 13px; color: #f3ece6; margin: 15px 0; line-height: 1.6;">
                    ✅ <strong>Ważność pakietu:</strong> +${daysToAdd} dni<br/>
                    ✅ <strong>Przyznane tokeny AI:</strong> +${tokenIncrement} ocen wypracowań<br/>
                    ✅ <strong>Baza notatek i lektur:</strong> Pełny dostęp bez limitów
                  </div>
                  <a href="https://wiedzaszytanamiare.pl" style="display: inline-block; background-color: #c68a4c; color: #1a1614; padding: 12px 22px; text-decoration: none; font-weight: bold; border-radius: 8px; font-size: 13px; margin: 10px 0 20px 0;">
                    Wejdź do Kącika Maturalnego →
                  </a>

                  <div style="border-top: 1px solid #332b27; padding-top: 15px; font-size: 11px; line-height: 1.5; color: #8c7f76; font-family: sans-serif;">
                    <p style="margin: 4px 0;"><strong style="color: #b5a498;">Potwierdzenie zawarcia umowy o dostarczenie treści cyfrowych:</strong></p>
                    <p style="margin: 4px 0;">• <strong>Usługa:</strong> ${displayTierName}</p>
                    <p style="margin: 4px 0;">• <strong>Cena:</strong> ${amountPaid} PLN</p>
                    <p style="margin: 4px 0;">• <strong>Data zawarcia umowy:</strong> ${purchaseDate}</p>
                    <p style="margin: 4px 0;">• <strong>ID transakcji:</strong> ${transactionId}</p>
                    <p style="margin-top: 10px; font-style: italic;">
                      Zgodnie z wyrażoną przez Ciebie podczas zakupu zgodą na natychmiastowe rozpoczęcie świadczenia usługi cyfrowej oraz przyjęciem do wiadomości informacji o utracie prawa do odstąpienia, informujemy, że stosownie do art. 38 pkt 13 ustawy z dnia 30 maja 2014 r. o prawach konsumenta, prawo do odstąpienia od umowy wygasło z chwilą udostępnienia treści cyfrowej na Twoim koncie.
                    </p>
                  </div>
                </div>
              `,
            }).catch((e) => console.error('Błąd wysyłki e-maila:', e));
          }
        } catch (dbError: any) {
          console.error('Błąd aktualizacji bazy przy subskrypcji:', dbError.message);
          return NextResponse.json({ error: 'Błąd aktualizacji pakietu' }, { status: 500 });
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}