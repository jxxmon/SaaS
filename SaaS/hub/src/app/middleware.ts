import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Supported languages
const supportedLanguages = ['ko', 'ja'] as const
type SupportedLanguage = typeof supportedLanguages[number]

// Default language
const defaultLanguage: SupportedLanguage = 'ko'

// Language detection and redirect middleware
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  // Skip static files, API routes, and already localized paths
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/static') ||
    pathname.match(/^\/(ko|ja)(\/|$)/)
  ) {
    return NextResponse.next()
  }

  // Language detection order: cookie, Accept-Language header, then default
  let language: SupportedLanguage = defaultLanguage
  
  // Read the language from the cookie
  const cookieLanguage = request.cookies.get('language')?.value
  if (cookieLanguage && supportedLanguages.includes(cookieLanguage as SupportedLanguage)) {
    language = cookieLanguage as SupportedLanguage
  } else {
    // Detect the language from the Accept-Language header
    const acceptLanguage = request.headers.get('accept-language')
    if (acceptLanguage) {
      // Parse language tags, e.g. 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
      const languages = acceptLanguage.split(',').map(lang => {
        const [code] = lang.split(';')
        return code.trim().split('-')[0].toLowerCase()
      })
      
      // Find the first supported language match
      for (const lang of languages) {
        if (supportedLanguages.includes(lang as SupportedLanguage)) {
          language = lang as SupportedLanguage
          break
        }
      }
    }
  }

  // Redirect to the localized path
  const newUrl = new URL(, request.url)
  
  // Set a language cookie that expires in 30 days
  const response = NextResponse.redirect(newUrl)
  response.cookies.set('language', language, {
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: '/',
    sameSite: 'lax'
  })
  
  return response
}

// Configure which paths use the middleware
export const config = {
  matcher: [
    /*
     * Apply middleware to all requests except the following paths:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, robots.txt
     */
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt).*)',
  ],
}
