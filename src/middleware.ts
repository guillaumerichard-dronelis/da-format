import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/connexion", "/catalogue", "/api/v1"];

// Filtre rapide : sans cookie de session, on renvoie vers la connexion.
// La vérification complète (session valide, rôle) est faite côté serveur.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (!req.cookies.has("daf_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
