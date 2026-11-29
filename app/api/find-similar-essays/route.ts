// app/api/find-similar-essays/route.ts
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "../../lib/supabaseServer";
import { checkRateLimit, isTrustedOrigin } from "../../lib/security";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    if (!isTrustedOrigin(req)) {
      return NextResponse.json({ error: "Niedozwolone źródło żądania." }, { status: 403 });
    }

    const supabase = await getSupabaseServer();

    // 1. Bezpieczna weryfikacja autoryzacji przez getUser()
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Brak autoryzacji" }, { status: 401 });
    }

    // 2. Limit częstotliwości zapytań na użytkownika (ochrona budżetu Gemini)
    const rate = checkRateLimit(`similar-essays:${user.id}`, 10, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Zbyt wiele zapytań. Odczekaj chwilę przed kolejnym wyszukiwaniem." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    // 3. Weryfikacja aktywnego pakietu po stronie serwera
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("subscription_status, expires_at")
      .eq("id", user.id)
      .single();

    const activeStatuses = ["mini", "medium", "premium", "admin", "paid"];
    const hasActivePlan =
      !!profile &&
      activeStatuses.includes(profile.subscription_status) &&
      (!profile.expires_at || Date.now() <= new Date(profile.expires_at).getTime());

    if (!hasActivePlan) {
      return NextResponse.json(
        { error: "Ta funkcja wymaga aktywnego pakietu dostępu." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const queryText = typeof body?.queryText === "string" ? body.queryText.trim() : "";
    if (!queryText) {
      return NextResponse.json({ error: "Brak tekstu zapytania" }, { status: 400 });
    }

    if (queryText.length > 5000) {
      return NextResponse.json({ error: "Zapytanie jest zbyt długie (maksymalnie 5000 znaków)." }, { status: 400 });
    }

    // 2. SPÓJNY MODEL EMBEDDING (Zastąpienie text-embedding-004 modelem gemini-embedding-001)
    const embeddingModel = genAI.getGenerativeModel({ model: "models/gemini-embedding-001" });
    
    let queryVector: number[];
    try {
      console.log("-> Generowanie wektora embedding dla zapytania...");
      const embeddingResult = await embeddingModel.embedContent({
        content: { role: "user", parts: [{ text: queryText }] },
        outputDimensionality: 768, // Wymiary spójne z wektorami zapisanymi w pgvector
      } as any);

      if (!embeddingResult.embedding?.values) {
        throw new Error("Otrzymano pusty wynik wektora z API Google");
      }
      queryVector = embeddingResult.embedding.values;
    } catch (aiError) {
      console.error("!!! Błąd generowania wektora embedding:", aiError);
      return NextResponse.json(
        { error: "Usługa generowania wektorów AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę." },
        { status: 503 }
      );
    }

    // 3. Wywołanie funkcji RPC w Postgresie do dopasowania cosinusowego (Z podwyższonym progiem)
    const { data: matches, error: rpcError } = await supabase.rpc("match_essays", {
      query_embedding: queryVector,
      match_threshold: 0.80, // Podwyższony próg podobieństwa semantycznego (z 0.65) dla precyzyjniejszych wyników RAG
      match_count: 5          // Maksymalnie 5 wyników
    });

    if (rpcError) {
      throw rpcError;
    }

    return NextResponse.json({ success: true, matches });

  } catch (error: any) {
    console.error("Błąd podczas wyszukiwania semantycznego:", error);
    return NextResponse.json({ error: "Wystąpił błąd podczas przeszukiwania bazy." }, { status: 500 });
  }
}