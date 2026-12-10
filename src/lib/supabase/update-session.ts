import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";

export async function updateSession(request: NextRequest): Promise<{
    response: NextResponse;
    userEmail: string | null;
}> {
    let response = NextResponse.next({ request });

    const supabase = createServerClient(
        publicEnv.supabaseUrl,
        publicEnv.supabasePublishableKey,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({name, value }) =>
                        request.cookies.set(name, value),
                    );
                    response = NextResponse.next({ request });
                    cookiesToSet.forEach(({ name, value, options}) =>
                        response.cookies.set(name, value, options),
                    );
                },
            },
        },
    );

    const { data, error } = await supabase.auth.getUser();
    return {
        response,
        userEmail: error ? null : (data.user?.email ?? null),
    };
}