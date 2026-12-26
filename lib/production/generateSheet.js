
import sharp from "sharp";

export const runtime = "nodejs";

const SHEET_WIDTH = 1200;
const SHEET_HEIGHT = 1800;

const PHOTO_WIDTH = 236;
const PHOTO_HEIGHT = 354;

// Four photo positions on the 4R sheet.
const photoPositions = [
  { left: 220, top: 180 },
  { left: 744, top: 180 },
  { left: 220, top: 650 },
  { left: 744, top: 650 },
];

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export async function POST(request) {
  try {
    const formData = await request.formData();

    const photoBuffers = [];

    // Validate and read exactly four photos.
    for (let i = 1; i <= 4; i++) {
      const file = formData.get(`photo${i}`);

      if (!file || typeof file.arrayBuffer !== "function") {
        return Response.json(
          { error: `Photo ${i} is missing.` },
          { status: 400 }
        );
      }

      if (!ACCEPTED_TYPES.includes(file.type)) {
        return Response.json(
          { error: `Photo ${i} has an unsupported format.` },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return Response.json(
          { error: `Photo ${i} exceeds the 10 MB limit.` },
          { status: 400 }
        );
      }

      photoBuffers.push(
        Buffer.from(await file.arrayBuffer())
      );
    }

    // Resize and crop each photo to 2 × 3 cm proportions.
    const photoLayers = await Promise.all(
      photoBuffers.map(async (buffer, index) => {
        const resizedPhoto = await sharp(buffer)
          .rotate()
          .resize(PHOTO_WIDTH, PHOTO_HEIGHT, {
            fit: "cover",
            position: "centre",
          })
          .jpeg({ quality: 95 })
          .toBuffer();

        return {
          input: resizedPhoto,
          left: photoPositions[index].left,
          top: photoPositions[index].top,
        };
      })
    );

    // Create a cutting-guide overlay and an empty activation card.
    const overlaySvg = `
      <svg width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}"
           xmlns="http://www.w3.org/2000/svg">

        <g fill="none" stroke="#555" stroke-width="2"
           stroke-dasharray="10 8">

          ${photoPositions.map(({ left, top }) => `
            <rect x="${left}" y="${top}"
              width="${PHOTO_WIDTH}" height="${PHOTO_HEIGHT}" />
          `).join("")}

          <rect x="350" y="1280" width="500" height="180" />

        </g>

        <g fill="#222" font-family="Arial, sans-serif">
          <text x="600" y="1335" text-anchor="middle"
                font-size="25" font-weight="bold">
            ACTIVATE YOUR ACCOUNT
          </text>

          <text x="600" y="1380" text-anchor="middle"
                font-size="19">
            Activation code
          </text>
        </g>
      </svg>
    `;

    const overlayBuffer = Buffer.from(overlaySvg);

    // Create the white 4R sheet and place everything on it.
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
        {
          input: overlayBuffer,
          left: 0,
          top: 0,
        },
      ])
      .withMetadata({ density: 300 })
      .jpeg({ quality: 95 })
      .toBuffer();

    return new Response(jpegBuffer, {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Disposition":
          'attachment; filename="production-sheet.jpg"',
        "Cache-Control": "no-store",
      },
    });

  } catch (error) {
    console.error("JPEG generation error:", error);

    return Response.json(
      { error: "Could not generate the print sheet." },
      { status: 500 }
    );
  }
}
