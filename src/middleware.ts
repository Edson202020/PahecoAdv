import { withAuth } from "next-auth/middleware";

export default withAuth({ pages: { signIn: "/login" } });

// Tudo exige login, exceto a tela de login, a autenticação, as rotinas (protegidas por CRON_SECRET),
// o webhook do WhatsApp (protegido pela assinatura da Meta) e arquivos estáticos.
export const config = {
  matcher: ["/((?!login|api/auth|api/cron|api/whatsapp|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon|apple-icon|logo.png).*)"],
};
