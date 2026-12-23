import { config } from "../config";

/**
 * A small page for visitors we can't send on, for example because the link has
 * expired. They clicked a link and expected a website, so a line of JSON would
 * be a rude surprise.
 *
 * It carries its own styles, so it still looks right if the web app is down.
 * The text always comes from our own code and never from a visitor. If that
 * ever changes, it has to be escaped first.
 */
export function messagePage({ title, detail }: { title: string; detail: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #eef1f5;
      color: #14181f;
      font: 18px/1.5 system-ui, sans-serif;
    }
    main { max-width: 26rem; padding: 2rem; }
    h1 { margin: 0 0 0.5rem; font-size: 2rem; line-height: 1.15; }
    p { margin: 0 0 1.5rem; color: #4a5361; }
    a {
      display: inline-block;
      padding: 0.65rem 1.1rem;
      border-radius: 6px;
      background: #ffc820;
      color: #14181f;
      font-weight: 600;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${detail}</p>
    <a href="${config.clientUrl}">Shorten a link</a>
  </main>
</body>
</html>`;
}
