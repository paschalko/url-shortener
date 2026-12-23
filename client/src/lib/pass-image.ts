import type { ShortLink } from "./api";
import { formatDateTime } from "./dates";
import { withoutScheme } from "./url";

/**
 * Draws a link as a boarding pass picture that people can post or send.
 *
 * It's all done in the browser with a canvas. The server never has to make
 * images, and the picture is ready the moment you ask for it.
 */

// 1200 by 630 is the size most social networks and chat apps show in full.
const WIDTH = 1200;
const HEIGHT = 630;

const MARGIN = 40;
const PADDING = 56;
const STUB_X = 800;
const NOTCH_RADIUS = 22;
const QR_SIZE = 248;

const INK = "#14181f";
const YELLOW = "#ffc820";

const MONO = '"B612 Mono", monospace';
const SANS = "Barlow, sans-serif";

export async function createPassImage(link: ShortLink, qrCode: SVGElement): Promise<File> {
  // A canvas doesn't wait for fonts by itself. If they weren't ready yet, the
  // picture would quietly come out in the wrong one.
  await Promise.all([
    document.fonts.load(`700 60px ${MONO}`),
    document.fonts.load(`500 26px ${SANS}`),
    document.fonts.load(`600 34px ${SANS}`),
  ]);
  const qrImage = await svgToImage(qrCode);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  drawPaper(ctx);
  drawDetails(ctx, link);
  drawStub(ctx, qrImage);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The browser could not create the image");
  return new File([blob], `boarding-pass-${link.slug}.png`, { type: "image/png" });
}

/** The yellow card on a dark background, with a tear line and two notches. */
function drawPaper(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = YELLOW;
  ctx.beginPath();
  ctx.roundRect(MARGIN, MARGIN, WIDTH - 2 * MARGIN, HEIGHT - 2 * MARGIN, 24);
  ctx.fill();

  // The notches are just circles in the background colour.
  ctx.fillStyle = INK;
  for (const y of [MARGIN, HEIGHT - MARGIN]) {
    ctx.beginPath();
    ctx.arc(STUB_X, y, NOTCH_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(STUB_X, MARGIN + NOTCH_RADIUS + 12);
  ctx.lineTo(STUB_X, HEIGHT - MARGIN - NOTCH_RADIUS - 12);
  ctx.stroke();
}

function drawDetails(ctx: CanvasRenderingContext2D, link: ShortLink): void {
  const x = MARGIN + PADDING;
  const maxWidth = STUB_X - PADDING - x;
  ctx.fillStyle = INK;

  ctx.font = `600 34px ${SANS}`;
  ctx.fillText("Boarding pass", x, 128);

  // The address and the ending go on separate lines, so that the ending, which
  // is the part people remember, can be as big as possible.
  const shortUrl = withoutScheme(link.shortUrl);
  const slash = shortUrl.lastIndexOf("/");
  fitText(ctx, shortUrl.slice(0, slash + 1), x, 236, maxWidth, 36);
  fitText(ctx, link.slug, x, 318, maxWidth, 76);

  drawLabelled(ctx, "Destination", new URL(link.destinationUrl).hostname, x, 412, maxWidth);
  // A picture can't update itself, so we don't print how many seats are left.
  const seats = link.maxClicks === null ? "Unlimited" : `Limited to ${link.maxClicks}`;
  drawLabelled(ctx, "Seats", seats, x, 514, maxWidth / 2 - 20);
  drawLabelled(
    ctx,
    "Boards until",
    link.expiresAt ? formatDateTime(link.expiresAt) : "Any time",
    x + maxWidth / 2,
    514,
    maxWidth / 2,
  );
}

function drawStub(ctx: CanvasRenderingContext2D, qrImage: HTMLImageElement): void {
  const centre = (STUB_X + WIDTH - MARGIN) / 2;
  const left = centre - QR_SIZE / 2;
  const top = 150;

  // Phones scan a code more reliably with a plain white border around it.
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(left - 20, top - 20, QR_SIZE + 40, QR_SIZE + 40, 12);
  ctx.fill();
  ctx.drawImage(qrImage, left, top, QR_SIZE, QR_SIZE);

  ctx.fillStyle = INK;
  ctx.font = `600 34px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText("Scan to board", centre, 490);
  ctx.textAlign = "left";
}

function drawLabelled(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
): void {
  ctx.font = `500 26px ${SANS}`;
  ctx.fillText(label, x, y - 38);
  ctx.font = `600 34px ${SANS}`;
  ctx.fillText(shorten(ctx, value, maxWidth), x, y);
}

/** Writes text as large as it can, up to maxSize, without running out of room. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxSize: number,
): void {
  ctx.font = `700 ${maxSize}px ${MONO}`;
  const width = ctx.measureText(text).width;
  if (width > maxWidth) {
    ctx.font = `700 ${Math.floor((maxSize * maxWidth) / width)}px ${MONO}`;
  }
  ctx.fillText(text, x, y);
}

/** Cuts text that is too wide and ends it with "…". */
function shorten(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let short = text;
  while (short && ctx.measureText(`${short}…`).width > maxWidth) short = short.slice(0, -1);
  return `${short}…`;
}

/** The QR code is already on the page as an SVG, so we reuse that one. */
async function svgToImage(svg: SVGElement): Promise<HTMLImageElement> {
  const source = new XMLSerializer().serializeToString(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  await image.decode();
  return image;
}
