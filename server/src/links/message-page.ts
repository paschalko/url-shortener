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
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 3rem 6rem;
      padding: 3rem 1.5rem;
      box-sizing: border-box;
      background: #eceef0;
      color: #15171a;
      font: 19px/1.5 system-ui, sans-serif;
    }
    main { max-width: 30rem; }
    h1 { margin: 0 0 1.2rem; font-size: clamp(2.8rem, 8vw, 5rem); line-height: 1; letter-spacing: -0.045em; }
    p { margin: 0 0 2rem; font-size: 1.2rem; color: #5d636b; }
    a {
      display: inline-block;
      padding: 0.8rem 1.6rem;
      border-radius: 99px;
      background: #15171a;
      color: #fff;
      font-weight: 600;
      text-decoration: none;
    }

    /* The window from the home page, with its shade pulled all the way down. */
    .window { position: relative; width: min(340px, 70vw); aspect-ratio: 0.7; }
    .window div { position: absolute; }
    .frame {
      inset: 0;
      border-radius: 47% / 35%;
      background: linear-gradient(155deg, #fdfdfd, #d9dce0 60%, #c6cad0);
      box-shadow: 0 50px 70px -30px rgb(30 40 55 / 0.4), 0 8px 18px rgb(30 40 55 / 0.12), inset 0 2px 3px #fff, inset 0 -5px 12px rgb(40 50 65 / 0.2);
    }
    .recess {
      inset: 6.6% 9.4%;
      border-radius: 46% / 34%;
      background: linear-gradient(160deg, #aeb3ba, #eff0f2 45%, #fff);
      box-shadow: inset 0 14px 26px rgb(25 32 44 / 0.42), inset 0 -3px 5px #fff;
    }
    .shade {
      inset: 11% 15.5%;
      border-radius: 45% / 33%;
      background: linear-gradient(#e9ebed, #f1f2f4 40%, #dfe2e6);
      box-shadow: 0 0 0 3px #8b919a, inset 0 10px 26px rgb(10 20 40 / 0.35);
    }
    .handle {
      left: 40%;
      bottom: 17%;
      width: 20%;
      height: 7px;
      border-radius: 9px;
      background: #c2c7cd;
      box-shadow: inset 0 2px 2px rgb(30 40 55 / 0.3), 0 1px #fff;
    }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${detail}</p>
    <a href="${config.clientUrl}">Shorten a link</a>
  </main>
  <div class="window" aria-hidden="true">
    <div class="frame"></div>
    <div class="recess"></div>
    <div class="shade"></div>
    <div class="handle"></div>
  </div>
</body>
</html>`;
}
