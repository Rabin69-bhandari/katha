
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const BUCKET = "katha-production"

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request) {
  try {
    // 1. Verify logged-in admin
    const supabase = await createClient();

    const { data, error: authError } =
      await supabase.auth.getClaims();

    const claims = data?.claims;

    const isAdmin =
      !authError &&
      claims?.email?.toLowerCase() ===
        process.env.KATHA_ADMIN_EMAIL?.toLowerCase();

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized access." },
        { status: 401 }
      );
    }

    // 2. Validate environment variables
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SECRET_KEY
    ) {
      throw new Error("Supabase server configuration is missing.");
    }

    // 3. Validate photo content types
    const body = await request.json();
    const { contentTypes } = body;

    if (
      !Array.isArray(contentTypes) ||
      contentTypes.length !== 4 ||
      !contentTypes.every((type) => EXTENSIONS[type])
    ) {
      return NextResponse.json(
        { error: "Exactly four valid photo types are required." },
        { status: 400 }
      );
    }

    // 4. Create privileged Supabase client
    const supabaseAdmin = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SECRET_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // 5. Create unique production job
    const jobId = randomUUID();

    const photoPaths = contentTypes.map((type, index) => {
      return `temporary/${jobId}/photo${index + 1}.${EXTENSIONS[type]}`;
    });

    // 6. Save job information in database
    const { error: insertError } = await supabaseAdmin
      .from("production_jobs")
      .insert({
        id: jobId,
        photo_1_path: photoPaths[0],
        photo_2_path: photoPaths[1],
        photo_3_path: photoPaths[2],
        photo_4_path: photoPaths[3],
      });

    if (insertError) {
      throw insertError;
    }

    // 7. Generate signed upload permissions
    const uploadPermissions = [];

    for (const path of photoPaths) {
      const { data: uploadData, error: uploadError } =
        await supabaseAdmin.storage
          .from(BUCKET)
          .createSignedUploadUrl(path);

          console.log("Signed upload generated:", {
  path,
  hasToken: Boolean(uploadData?.token),
  hasSignedUrl: Boolean(uploadData?.signedUrl),
  error: uploadError?.message,
});

      if (uploadError) {
        throw uploadError;
      }

      uploadPermissions.push({
        path,
        token: uploadData.token,
      });
    }

    // 8. Return upload permissions to browser
    return NextResponse.json({
      success: true,
      jobId,
      uploads: uploadPermissions,
    });

  } catch (error) {
    console.error("Production upload error:", error);

    return NextResponse.json(
      { error: "Unable to prepare photo uploads." },
      { status: 500 }
    );
  }
}
