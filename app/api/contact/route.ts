// app/api/contact/route.ts
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { checkRateLimit, escapeHtml, getClientIp, isTrustedOrigin } from "@/app/lib/security";

// Inicjalizujemy klienta Resend kluczem produkcyjnym z Vercela
const resend = new Resend(process.env.RESEND_API_KEY || "");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    if (!isTrustedOrigin(req)) {
      return NextResponse.json({ error: "Niedozwolone źródło żądania." }, { status: 403 });
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(`contact:${ip}`, 3, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Zbyt wiele wiadomości w krótkim czasie. Spróbuj ponownie za kilka minut." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!email || !subject || !message) {
      return NextResponse.json(
        { error: "Wszystkie pola są wymagane." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email) || email.length > 254) {
      return NextResponse.json(
        { error: "Podaj poprawny adres e-mail." },
        { status: 400 }
      );
    }

    if (subject.length > 150) {
      return NextResponse.json(
        { error: "Temat wiadomości jest zbyt długi (maksymalnie 150 znaków)." },
        { status: 400 }
      );
    }

    if (message.length < 5 || message.length > 3000) {
      return NextResponse.json(
        { error: "Treść wiadomości musi mieć od 5 do 3000 znaków." },
        { status: 400 }
      );
    }

    const safeEmail = escapeHtml(email);
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message);

    // Wysyłamy e-mail przez zweryfikowaną domenę produkcyjną
    const { data, error } = await resend.emails.send({
      from: "Wiedza Szyta na Miarę <kontakt@wiedzaszytanamiare.pl>",
      to: "wiedzaszytanamiare@gmail.com",
      replyTo: email,
      subject: `[Wiedza Szyta na Miarę] ${subject.replace(/[\r\n]+/g, " ")}`,
      html: `
        <div style="font-family: 'Georgia', serif, sans-serif; padding: 25px; color: #e5e5e5; background-color: #1a1614; border-radius: 12px; max-width: 600px; border: 1px solid #332b27;">
          <h2 style="color: #c68a4c; border-bottom: 1px solid #332b27; padding-bottom: 12px; font-size: 20px; margin-top: 0;">
            Nowa wiadomość z formularza kontaktowego
          </h2>
          <p style="font-size: 14px; margin: 10px 0; color: #d4c5b9;">
            <strong style="color: #c68a4c;">Od nadawcy:</strong> ${safeEmail}
          </p>
          <p style="font-size: 14px; margin: 10px 0; color: #d4c5b9;">
            <strong style="color: #c68a4c;">Temat:</strong> ${safeSubject}
          </p>
          <p style="margin-top: 20px; font-weight: bold; font-size: 14px; color: #c68a4c;">Treść wiadomości:</p>
          <div style="white-space: pre-wrap; background: #26201c; padding: 18px; border-radius: 8px; border: 1px solid #3d332d; font-size: 14px; line-height: 1.6; color: #f3ece6;">
${safeMessage}
          </div>
          <p style="margin-top: 20px; font-size: 12px; color: #8c7f76; border-top: 1px solid #332b27; padding-top: 12px;">
            Wiadomość wysłana z formularza na stronie wiedzaszytanamiare.pl. Wystarczy kliknąć „Odpowiedz”, aby napisać bezpośrednio do użytkownika.
          </p>
        </div>
      `,
    });

    if (error) {
      console.error("Błąd wysyłania e-maila przez Resend API:", error);
      return NextResponse.json(
        { error: "Nie udało się wysłać wiadomości. Spróbuj ponownie za chwilę." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("Błąd krytyczny serwera pocztowego:", error);
    return NextResponse.json(
      { error: "Wystąpił błąd serwera podczas wysyłania." },
      { status: 500 }
    );
  }
}