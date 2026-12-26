import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const SHEET_WIDTH = 1200;
const SHEET_HEIGHT = 1800;

const SCALE = SHEET_WIDTH / 360;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const px = (value) => Math.round(value * SCALE);

// Generate a random 7-character activation code.
function generateActivationCode() {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let code = "";

  while (code.length < 7) {
    const bytes = randomBytes(16);

    for (const byte of bytes) {
      if (byte >= 252) continue;

      code += characters[byte % characters.length];

      if (code.length === 7) break;
    }
  }

  return code;
}

const PHOTO_POSITIONS = [
  { left: px(36), top: px(16.2) },
  { left: px(144), top: px(16.2) },
  { left: px(36), top: px(135) },
  { left: px(144), top: px(135) },
];

const PHOTO_WIDTH = px(360 * 0.1967);
const PHOTO_HEIGHT = px(540 * 0.1967);

const CARDS = [
  {
    left: px(18),
    top: px(540 * 0.47),
    width: px(360 * 0.90),
    height: px(540 * 0.25),
    image: "Katha1.png",
  },
  {
    left: px(360 * 0.07),
    top: px(540 * 0.73),
    width: px(360 * 0.85),
    height: px(540 * 0.25),
    image: "Katha2.png",
  },
];

const CARD_PADDING = px(8);
const BORDER_WIDTH = px(1);

const KATHA2_RECTANGLE = {
  x: px(70),
  y: px(487),
  width: px(50),
  height: px(12),
};

export async function POST(request) {
  try {
    // =========================================
    // 1. VERIFY ADMIN AUTHENTICATION
    // =========================================

    const supabase = await createServerClient();

    const { data, error: authError } =
      await supabase.auth.getClaims();

    const claims = data?.claims;

    const isAdmin =
      !authError &&
      claims?.email?.toLowerCase() ===
        process.env.KATHA_ADMIN_EMAIL?.toLowerCase();

    if (!isAdmin) {
      return Response.json(
        { error: "Unauthorized access." },
        { status: 401 }
      );
    }

    // =========================================
    // 2. INITIALIZE SUPABASE ADMIN CLIENT
    // =========================================

    const adminSupabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SECRET_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // =========================================
    // 3. VALIDATE UPLOADED PHOTOS
    // =========================================

    const formData = await request.formData();

    const files = [1, 2, 3, 4].map((number) =>
      formData.get(`photo${number}`)
    );

    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== "function") {
        return Response.json(
          { error: "Please upload all four photos." },
          { status: 400 }
        );
      }

      if (!ACCEPTED_TYPES.includes(file.type)) {
        return Response.json(
          {
            error: "Only JPG, PNG and WebP images are supported.",
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return Response.json(
          {
            error: "Each photo must be smaller than 10 MB.",
          },
          { status: 400 }
        );
      }
    }

    // =========================================
    // 4. GENERATE ACTIVATION CODE
    // =========================================

    const activationCode = generateActivationCode();

    // =========================================
    // 5. PROCESS CUSTOMER PHOTOS
    // =========================================

    const photoLayers = [];

    for (let index = 0; index < files.length; index++) {
      const inputBuffer = Buffer.from(
        await files[index].arrayBuffer()
      );

      const processedBuffer = await sharp(inputBuffer)
        .rotate()
        .resize(
          PHOTO_WIDTH - BORDER_WIDTH * 2,
          PHOTO_HEIGHT - BORDER_WIDTH * 2,
          {
            fit: "cover",
            position: "centre",
          }
        )
        .jpeg({ quality: 95 })
        .toBuffer();

      photoLayers.push({
        input: processedBuffer,
        left: PHOTO_POSITIONS[index].left + BORDER_WIDTH,
        top: PHOTO_POSITIONS[index].top + BORDER_WIDTH,
      });
    }

    // =========================================
    // 6. LOAD KATHA CARDS
    // =========================================

    const cardLayers = await Promise.all(
      CARDS.map(async (card) => {
        const imagePath = path.join(
          process.cwd(),
          "public",
          "images",
          card.image
        );

        const imageBuffer = await readFile(imagePath);

        const innerWidth =
          card.width - (CARD_PADDING + BORDER_WIDTH) * 2;

        const innerHeight =
          card.height - (CARD_PADDING + BORDER_WIDTH) * 2;

        const processedCard = await sharp(imageBuffer)
          .resize(innerWidth, innerHeight, {
            fit: "fill",
          })
          .png()
          .toBuffer();

        return {
          input: processedCard,
          left: card.left + CARD_PADDING + BORDER_WIDTH,
          top: card.top + CARD_PADDING + BORDER_WIDTH,
        };
      })
    );

    // =========================================
    // 7. DRAW ACTIVATION CODE AND BORDERS
    // =========================================

    const borderSvg = `
      <svg
        width="${SHEET_WIDTH}"
        height="${SHEET_HEIGHT}"
        xmlns="http://www.w3.org/2000/svg"
      >

        <g
          fill="none"
          stroke="#000000"
          stroke-width="${BORDER_WIDTH * 0.5}"
        >
          ${PHOTO_POSITIONS.map(
            (position) => `
              <rect
                x="${position.left + BORDER_WIDTH}"
                y="${position.top + BORDER_WIDTH}"
                width="${PHOTO_WIDTH - BORDER_WIDTH * 2}"
                height="${PHOTO_HEIGHT - BORDER_WIDTH * 2}"
              />
            `
          ).join("")}
        </g>

        <rect
          x="${KATHA2_RECTANGLE.x}"
          y="${KATHA2_RECTANGLE.y}"
          width="${KATHA2_RECTANGLE.width}"
          height="${KATHA2_RECTANGLE.height}"
          fill="#13120d"
          stroke="#13120d"
          stroke-width="${px(1)}"
        />

        <text
          x="${KATHA2_RECTANGLE.x + KATHA2_RECTANGLE.width / 2}"
          y="${KATHA2_RECTANGLE.y + KATHA2_RECTANGLE.height / 2}"
          font-size="${px(8)}"
          font-family="Arial"
          font-weight="bold"
          fill="#ffffff"
          text-anchor="middle"
          dominant-baseline="middle"
          letter-spacing="${px(0.5)}"
        >
          ${activationCode}
        </text>

      </svg>
    `;

    // =========================================
    // 8. GENERATE FINAL 4R JPEG
    // =========================================

    const jpegBuffer = await sharp({
      create: {
        width: SHEET_WIDTH,
        height: SHEET_HEIGHT,
        channels: 3,
        background: "#ffffff",
      },
    })
      .composite([
        ...photoLayers,
        ...cardLayers,
        {
          input: Buffer.from(borderSvg),
          left: 0,
          top: 0,
        },
      ])
      .withMetadata({ density: 300 })
      .jpeg({
        quality: 95,
        chromaSubsampling: "4:4:4",
      })
      .toBuffer();

    // =========================================
    // 9. SAVE ACTIVATION CODE IN SUPABASE
    // =========================================

    const { error: insertError } = await adminSupabase
      .from("activation_codes")
      .insert({
        code: activationCode,
      });

    if (insertError) {
      console.error(
        "Activation code database error:",
        insertError
      );

      return Response.json(
        {
          error:
            "Could not save activation code. Please try again.",
        },
        { status: 500 }
      );
    }

    // =========================================
    // 10. RETURN JPEG
    // =========================================

    return new Response(jpegBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Disposition":
          'attachment; filename="production-sheet.jpg"',
        "X-Activation-Code": activationCode,
        "Cache-Control": "no-store",
      },
    });

  } catch (error) {
    console.error("Print sheet generation error:", error);

    return Response.json(
      {
        error:
          "Could not generate the print sheet. Please try again.",
      },
      { status: 500 }
    );
  }
}