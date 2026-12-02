import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  if (token?.role !== "admin") return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = url.pathname.replace(/^\/super-admin(?=\/|$)/, "/admin");
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/super-admin/:path*"],
};
