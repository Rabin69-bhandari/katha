
import * as fontkit from "fontkit";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const BUCKET = "katha-production";

const SHEET_WIDTH = 1200;
const SHEET_HEIGHT = 1800;

const SCALE = SHEET_WIDTH / 360;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ACCEPTED_FORMATS = ["jpeg", "png", "webp"];

// Customer photo brightness adjustment


const px = (value) => Math.round(value * SCALE);


// =========================================
// GENERATE ACTIVATION CODE
// =========================================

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


// =========================================
// PHOTO POSITIONS
// =========================================

const PHOTO_POSITIONS = [
  { left: px(36), top: px(16.2) },
  { left: px(144), top: px(16.2) },
  { left: px(36), top: px(135) },
  { left: px(144), top: px(135) },
];

const PHOTO_WIDTH = px(360 * 0.1967);
const PHOTO_HEIGHT = px(540 * 0.1967);


// =========================================
// KATHA CARDS
// =========================================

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


// =========================================
// GENERATE ACTIVATION CODE SVG
// =========================================

async function createActivationCodeSvg(code, rectangle) {
  const fontPath = path.join(
    process.cwd(),
    "public",
    "fonts",
    "ARIALBD.TTF"
  );

  const fontBuffer = await readFile(fontPath);
  const font = fontkit.create(fontBuffer);

  const fontSize = px(8);
  const letterSpacing = px(0.5);

  const run = font.layout(code);
  const scale = fontSize / font.unitsPerEm;

  const totalWidth =
    run.positions.reduce(
      (sum, position) => sum + position.xAdvance,
      0
    ) * scale +
    (code.length - 1) * letterSpacing;

  const startX =
    rectangle.x + (rectangle.width - totalWidth) / 2;

  const baselineY =
    rectangle.y +
    rectangle.height / 2 +
    ((font.ascent + font.descent) / 2) * scale;

  let currentX = startX;

  const paths = run.glyphs.map((glyph, index) => {
    const position = run.positions[index];

    const svgPath = glyph.path.toSVG();

    const result = `
      <path
        d="${svgPath}"
        transform="translate(
          ${currentX + position.xOffset * scale}
          ${baselineY - position.yOffset * scale}
        ) scale(${scale} ${-scale})"
        fill="#ffffff"
      />
    `;

    currentX +=
      position.xAdvance * scale + letterSpacing;

    return result;
  });

  return `<g>${paths.join("")}</g>`;
}


// =========================================
// MAIN API
// =========================================

export async function POST(request) {
  let jobId = null;
  let adminSupabase = null;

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

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.SUPABASE_SECRET_KEY
    ) {
      throw new Error(
        "Supabase server configuration is missing."
      );
    }

    adminSupabase = createSupabaseClient(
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
    // 3. RECEIVE JOB ID AND PHOTO PATHS
    // =========================================

    const body = await request.json();

    jobId = body.jobId;
    const requestedPaths = body.photoPaths;

    const brightness = Number(body.brightness ?? 1);

if (
  !Number.isFinite(brightness) ||
  brightness < 0.8 ||
  brightness > 1.3
) {
  return Response.json(
    { error: "Invalid brightness value." },
    { status: 400 }
  );
}

    if (
      typeof jobId !== "string" ||
      !Array.isArray(requestedPaths) ||
      requestedPaths.length !== 4 ||
      !requestedPaths.every(
        (item) => typeof item === "string"
      )
    ) {
      return Response.json(
        {
          error: "Invalid production job or photo paths.",
        },
        { status: 400 }
      );
    }


    // =========================================
    // 4. GET AUTHORITATIVE PHOTO PATHS FROM DB
    // =========================================

    const { data: job, error: jobError } =
      await adminSupabase
        .from("production_jobs")
        .select(
          "id, photo_1_path, photo_2_path, photo_3_path, photo_4_path, status"
        )
        .eq("id", jobId)
        .single();

    if (jobError || !job) {
      console.error(
        "Production job lookup error:",
        jobError
      );

      return Response.json(
        { error: "Production job not found." },
        { status: 404 }
      );
    }

    if (job.status !== "uploaded") {
      return Response.json(
        {
          error:
            "This production job has already been processed or is unavailable.",
        },
        { status: 409 }
      );
    }

    const photoPaths = [
      job.photo_1_path,
      job.photo_2_path,
      job.photo_3_path,
      job.photo_4_path,
    ];

    if (
      photoPaths.some(
        (photoPath) =>
          !photoPath.startsWith(`temporary/${jobId}/`)
      ) ||
      JSON.stringify(requestedPaths) !==
        JSON.stringify(photoPaths)
    ) {
      return Response.json(
        {
          error: "Photo paths do not match this production job.",
        },
        { status: 400 }
      );
    }

    await adminSupabase
      .from("production_jobs")
      .update({ status: "processing" })
      .eq("id", jobId);


    // =========================================
    // 5. DOWNLOAD PHOTOS FROM PRIVATE STORAGE
    // =========================================

    const photoBuffers = await Promise.all(
      photoPaths.map(async (photoPath, index) => {
        const { data: file, error: downloadError } =
          await adminSupabase.storage
            .from(BUCKET)
            .download(photoPath);

        if (downloadError || !file) {
          throw new Error(
            `Could not download photo ${index + 1}: ${
              downloadError?.message || "File not found."
            }`
          );
        }

        const buffer = Buffer.from(
          await file.arrayBuffer()
        );

        if (buffer.length > MAX_FILE_SIZE) {
          throw new Error(
            `Photo ${index + 1} exceeds the 10 MB limit.`
          );
        }

        const metadata = await sharp(buffer).metadata();

        if (!ACCEPTED_FORMATS.includes(metadata.format)) {
          throw new Error(
            `Photo ${index + 1} has an unsupported image format.`
          );
        }

        return buffer;
      })
    );


    // =========================================
    // 6. GENERATE ACTIVATION CODE
    // =========================================

    const activationCode = generateActivationCode();


    // =========================================
    // 7. PROCESS CUSTOMER PHOTOS WITH SHARP
    // =========================================

    const photoLayers = [];

    for (
      let index = 0;
      index < photoBuffers.length;
      index++
    ) {

      const processedBuffer = await sharp(
        photoBuffers[index]
      )
        .rotate()

        // Increase brightness of customer photos
        .modulate({
           brightness: brightness,
        })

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
        left:
          PHOTO_POSITIONS[index].left + BORDER_WIDTH,
        top:
          PHOTO_POSITIONS[index].top + BORDER_WIDTH,
      });
    }


    // =========================================
    // 8. LOAD AND PROCESS KATHA CARDS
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
          card.width -
          (CARD_PADDING + BORDER_WIDTH) * 2;

        const innerHeight =
          card.height -
          (CARD_PADDING + BORDER_WIDTH) * 2;

        const processedCard = await sharp(imageBuffer)
          .resize(innerWidth, innerHeight, {
            fit: "fill",
          })
          .png()
          .toBuffer();

        return {
          input: processedCard,
          left:
            card.left + CARD_PADDING + BORDER_WIDTH,
          top:
            card.top + CARD_PADDING + BORDER_WIDTH,
        };
      })
    );


    // =========================================
    // 9. DRAW ACTIVATION CODE AND BORDERS
    // =========================================

    const activationCodeSvg =
      await createActivationCodeSvg(
        activationCode,
        KATHA2_RECTANGLE
      );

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

        ${activationCodeSvg}

      </svg>
    `;


    // =========================================
    // 10. GENERATE FINAL 4R JPEG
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
    // 11. SAVE ACTIVATION CODE IN DATABASE
    // =========================================

    const { error: insertError } =
      await adminSupabase
        .from("activation_codes")
        .insert({
          code: activationCode,
        });

    if (insertError) {
      console.error(
        "Activation code database error:",
        insertError
      );

      throw new Error(
        "Could not save activation code. Please try again."
      );
    }


    // =========================================
    // 12. MARK PRODUCTION JOB COMPLETED
    // =========================================

    const { error: updateError } =
      await adminSupabase
        .from("production_jobs")
        .update({ status: "completed" })
        .eq("id", jobId);

    if (updateError) {
      console.error(
        "Production job update error:",
        updateError
      );
    }


    // =========================================
    // 13. RETURN JPEG TO BROWSER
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

    console.error(
      "Print sheet generation error:",
      error
    );

    // Mark job as failed if generation did not finish
    if (adminSupabase && jobId) {
      await adminSupabase
        .from("production_jobs")
        .update({ status: "failed" })
        .eq("id", jobId);
    }

    return Response.json(
      {
        error:
          error.message ||
          "Could not generate the print sheet. Please try again.",
      },
      { status: 500 }
    );
  }
}
