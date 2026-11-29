// app/api/notes-css/[...path]/route.ts
import { NextRequest, NextResponse } from 'next/server'

// Dozwolone wyłącznie statyczne zasoby pomocnicze (CSS, obrazy, fonty) — NIGDY .html ani inne pliki źródłowe
const ALLOWED_CONTENT_TYPES: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff: 'font/woff',
  woff2: 'font/woff2',
}

function isSafePathSegment(segment: string): boolean {
  if (!segment || segment === '.' || segment === '..') return false
  if (segment.includes('..') || segment.includes('\\') || segment.includes('/') || segment.includes('\0')) {
    return false
  }
  return true
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: filePath } = await params

  if (!Array.isArray(filePath) || filePath.length === 0 || filePath.length > 6) {
    return new NextResponse('Nieprawidłowa ścieżka zasobu', { status: 400 })
  }

  // Walidacja wszystkich segmentów ścieżki (ochrona przed path traversal)
  if (!filePath.every(isSafePathSegment)) {
    return new NextResponse('Nieprawidłowa ścieżka zasobu', { status: 400 })
  }

  // Ścisła biała lista rozszerzeń — blokuje m.in. pobieranie płatnych plików .html
  const fileName = filePath[filePath.length - 1]
  const dotIndex = fileName.lastIndexOf('.')
  const ext = dotIndex > 0 ? fileName.slice(dotIndex + 1).toLowerCase() : ''
  const contentType = ALLOWED_CONTENT_TYPES[ext]

  if (!contentType) {
    return new NextResponse('Niedozwolony typ pliku', { status: 403 })
  }

  try {
    const owner = 'skapon6'
    const repo = 'Notatki-Private-Matura-Projekt'

    const gitHubPath = filePath.map((seg) => encodeURIComponent(seg)).join('/')

    const response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${gitHubPath}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.GITHUB_NOTES_PAT}`,
          Accept: 'application/vnd.github.v3.raw',
        },
        next: { revalidate: 3600 },
      }
    )

    if (!response.ok) {
      console.error(`Błąd pobierania zasobu z GitHub: ${response.status} ${response.statusText}`)
      return new NextResponse('Nie znaleziono pliku', { status: 404 })
    }

    const fileBuffer = await response.arrayBuffer()
    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    }

    // Izolacja dla plików SVG (blokuje ewentualne skrypty w SVG na głównej domenie)
    if (ext === 'svg') {
      headers['Content-Security-Policy'] = "default-src 'none'; sandbox"
    }

    return new NextResponse(fileBuffer, { headers })
  } catch (err) {
    console.error('Błąd pobierania pliku z zewnętrznego serwera:', err)
    return new NextResponse('Błąd pobierania pliku', { status: 500 })
  }
}