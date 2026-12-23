import type { ShortLink } from "./api";
import { formatDateTime } from "./dates";
import { splitShortUrl } from "./url";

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

const INK = "#15171a";
const SOFT = "#5d636b";
const FONT = '"Instrument Sans Variable", sans-serif';

export async function createPassImage(link: ShortLink, qrCode: SVGElement): Promise<File> {
  // A canvas doesn't wait for fonts by itself. If they weren't ready yet, the
  // picture would quietly come out in the wrong one.
  await document.fonts.load(`600 60px ${FONT}`);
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

/** A white pass in front of the same sky as the window on the home page. */
function drawPaper(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#2d5fae");
  sky.addColorStop(0.5, "#8fbbe4");
  sky.addColorStop(0.85, "#f8cf9f");
  sky.addColorStop(1, "#f3ddcd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(MARGIN, MARGIN, WIDTH - 2 * MARGIN, HEIGHT - 2 * MARGIN, 32);
  ctx.fill();

  // Paint two circles of sky over the edges, and they look like cut-out notches.
  ctx.fillStyle = sky;
  for (const y of [MARGIN, HEIGHT - MARGIN]) {
    ctx.beginPath();
    ctx.arc(STUB_X, y, NOTCH_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "#b9bfc7";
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
  // The address and the ending go on separate lines, so that the ending, which
  // is the part people remember, can be as big as possible.
  const { host, ending } = splitShortUrl(link.shortUrl);
  ctx.fillStyle = SOFT;
  fitText(ctx, `${host}/`, x, 158, maxWidth, 38);
  ctx.fillStyle = INK;
  fitText(ctx, ending, x, 254, maxWidth, 96);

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
  const top = 156;

  ctx.drawImage(qrImage, left, top, QR_SIZE, QR_SIZE);

  ctx.fillStyle = INK;
  ctx.font = `600 34px ${FONT}`;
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
  ctx.fillStyle = SOFT;
  ctx.font = `400 27px ${FONT}`;
  ctx.fillText(label, x, y - 40);
  ctx.fillStyle = INK;
  ctx.font = `600 33px ${FONT}`;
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
  ctx.font = `600 ${maxSize}px ${FONT}`;
  const width = ctx.measureText(text).width;
  if (width > maxWidth) {
    ctx.font = `600 ${Math.floor((maxSize * maxWidth) / width)}px ${FONT}`;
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
