
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

export async function proxy(request) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

 const { data, error } = await supabase.auth.getClaims();

const claims = data?.claims;

const isAuthenticated = !error && !!claims;

const isAdmin =
  isAuthenticated &&
  claims?.email?.toLowerCase() ===
    process.env.KATHA_ADMIN_EMAIL?.toLowerCase();

  const pathname = request.nextUrl.pathname;

  // Protect admin routes
  if (
    (
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/production") ||
      pathname.startsWith("/jobs") ||
      pathname.startsWith("/activation-codes") ||
      pathname.startsWith("/settings")
    ) &&
    !isAdmin
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Redirect authenticated admin away from login
  if (pathname === "/" && isAdmin) {
    return NextResponse.redirect(
      new URL("/dashboard", request.url)
    );
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/production/:path*",
    "/jobs/:path*",
    "/activation-codes/:path*",
    "/settings/:path*",
  ],
};
