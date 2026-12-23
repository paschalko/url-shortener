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
      background: linear-gradient(100deg, #f4f5f6, #dde0e4);
      color: #15171a;
      font: 19px/1.5 system-ui, sans-serif;
    }
    main { max-width: 34rem; padding: 2rem; }
    h1 { margin: 0 0 1rem; font-size: clamp(2.6rem, 9vw, 4.5rem); line-height: 1; letter-spacing: -0.04em; }
    p { margin: 0 0 1.5rem; color: #5d636b; }
    a {
      display: inline-block;
      padding: 0.7rem 1.5rem;
      border-radius: 99px;
      background: #15171a;
      color: #fff;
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
