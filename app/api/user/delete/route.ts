import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { checkRateLimit, isTrustedOrigin } from '@/app/lib/security';

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: 'Niedozwolone źródło żądania.' }, { status: 403 });
  }

  const cookieStore = await cookies();

  // 1. Bezpieczna weryfikacja sesji użytkownika po stronie serwera przez getUser()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value; },
        set(name: string, value: string, options: any) { try { cookieStore.set({ name, value, ...options }); } catch {} },
        remove(name: string, options: any) { try { cookieStore.set({ name, value: '', ...options }); } catch {} }
      }
    }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Niezalogowany użytkownik' }, { status: 401 });
  }

  const rate = checkRateLimit(`delete-user:${user.id}`, 3, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Zbyt wiele prób. Spróbuj ponownie później.' }, { status: 429 });
  }

  const userId = user.id;

  // 2. Klient z prawami Service Role do trwałego usunięcia użytkownika z auth.users
  const adminSupabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { error } = await adminSupabase.auth.admin.deleteUser(userId);

  if (error) {
    console.error('Błąd podczas usuwania konta:', error);
    return NextResponse.json({ error: 'Nie udało się usunąć konta. Skontaktuj się z administratorem.' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}