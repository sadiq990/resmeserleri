// The sign-in page. It carries its own styles because everything else is still locked.
const PAINTING = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Thomas_Cole_-_The_Past_-_1838.jpg/960px-Thomas_Cole_-_The_Past_-_1838.jpg';
const PICTURE = `/img?u=${encodeURIComponent(PAINTING)}&large`;

/** What the sign-in page itself needs before anyone has signed in. */
export function isOpen({ pathname, searchParams }) {
  return pathname === '/api/login' || /^\/vendor\/fonts\/[\w-]+\.woff2$/.test(pathname) || (pathname === '/img' && searchParams.get('u') === PAINTING);
}

export const loginPage = (wrong) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0f2b26">
<title>Tablo</title>
<style>
@font-face { font-family: Archivo; src: url(/vendor/fonts/archivo-latin-wdth-normal.woff2) format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; }
@font-face { font-family: Archivo; src: url(/vendor/fonts/archivo-latin-ext-wdth-normal.woff2) format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; unicode-range: U+0100-02FF, U+1E00-1EFF; }
:root { color-scheme: dark; --edge: clamp(1.1rem, 5vw, 5rem); }
* { box-sizing: border-box; }
html, body { overflow-x: clip; }
main { position: relative; z-index: 1; }
body { margin: 0; min-height: 100svh; display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); align-items: center; gap: clamp(2rem, 6vw, 6rem); padding: 5.5rem var(--edge) 3rem; background: radial-gradient(120% 90% at 72% 30%, #24564c, #17403a 45%, #0f2b26) fixed; color: #f0f3ea; font: 400 1rem/1.55 Archivo, sans-serif; -webkit-font-smoothing: antialiased; }
header { position: absolute; inset: 0 0 auto; display: flex; justify-content: space-between; align-items: center; padding: .9rem var(--edge); }
header b { font-weight: 700; font-stretch: 125%; font-size: 1.35rem; letter-spacing: -.03em; }
h1 { margin: 0; font-size: clamp(2.1rem, 4.2vw, 3.9rem); font-weight: 600; font-stretch: 116%; letter-spacing: -.025em; line-height: 1.04; text-wrap: balance; }
main p { margin: 1.1rem 0 1.8rem; color: #b3c8bd; font-size: 1.0625rem; max-width: 38ch; }
form { display: grid; gap: .75rem; max-width: 27rem; }
label { font-weight: 600; }
.field { position: relative; }
input { width: 100%; min-height: 54px; padding: .5rem 6rem .5rem 1.35rem; border: 1px solid #5b8579; border-radius: 999px; background: #0f2b26; color: inherit; font: inherit; }
button { min-height: 54px; padding: .5rem 1.35rem; border: 0; border-radius: 999px; background: #dcae55; color: #14231f; font: inherit; font-weight: 650; cursor: pointer; transition: background .2s; }
button:hover { background: #ebc67f; }
.quiet { min-height: 44px; background: none; color: #f0f3ea; font-weight: 500; }
.quiet:hover { background: #ffffff14; }
header .quiet { margin-right: -1.1rem; }
.field .quiet { position: absolute; right: 5px; top: 5px; padding: 0 1rem; }
main .wrong { margin: 0; color: #ffc9a8; font-size: 1rem; }
:focus-visible { outline: 3px solid #dcae55; outline-offset: 3px; }
.art { position: relative; display: grid; justify-items: center; }
.art::before { content: ''; position: absolute; inset: -45% -20% -20%; background: radial-gradient(closest-side at 50% 42%, #ffdc9a66, #ffcf8226 50%, transparent); pointer-events: none; }
.lamp { position: relative; width: 46%; height: 11px; margin-bottom: 20px; border-radius: 6px; background: linear-gradient(#f3d492, #a87927 60%, #6e4c12); box-shadow: 0 5px 8px #0007; }
.lamp::after { content: ''; position: absolute; left: 3%; right: 3%; top: 10px; height: 3px; border-radius: 3px; background: #fff2cf; box-shadow: 0 0 18px 5px #ffdf9f; }
.art img { position: relative; display: block; width: 100%; height: auto; background: #6b5f4a; border: clamp(9px, 1.25vw, 18px) solid; border-color: #f0ce85 #a67a2b #8b6119 #d9ab4f; box-shadow: 0 2px 3px #0008, 0 22px 30px -8px #000a, 0 50px 70px -24px #000b; }
.art, .art::before { animation: on 1.1s ease-out; }
@keyframes on { from { filter: brightness(.45); } }
@media (max-width: 860px) {
  body { grid-template-columns: 1fr; align-content: center; gap: 2.25rem; }
  .art { order: -1; justify-self: center; width: min(100%, 60svh); }
  form { max-width: none; }
}
@media (prefers-reduced-motion: reduce) { .art, .art::before { animation: none; } }
</style>
</head>
<body>
<header><b>Tablo</b><button id="lang" class="quiet" type="button" hidden></button></header>
<main>
<h1 data-az="Qalereyaya xoş gəldin">Welcome to the gallery</h1>
<p data-az="Bu qalereya şəxsidir. Sənə verilən parolu yaz.">This gallery is private. Enter the password you were given.</p>
<form method="post" action="/api/login">
<label for="password" data-az="Parol">Password</label>
<div class="field"><input id="password" name="password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="wrong"' : ''}><button id="reveal" class="quiet" type="button" aria-pressed="false" data-az="Göstər" hidden>Show</button></div>
${wrong ? '<p id="wrong" class="wrong" role="alert" data-az="Parol düz gəlmədi. Yenidən yoxla.">That password did not match. Try again.</p>' : ''}
<button data-az="Daxil ol">Enter</button>
</form>
</main>
<div class="art"><div class="lamp"></div><img src="${PICTURE}" width="2000" height="1283" alt=""></div>
<script>
const $ = (id) => document.getElementById(id);
const texts = [...document.querySelectorAll('[data-az]')].map((el) => [el, el.textContent, el.dataset.az]);
let az = localStorage.getItem('tablo-language') === 'az';
function show() {
  document.documentElement.lang = az ? 'az' : 'en';
  for (const [el, en, other] of texts) el.textContent = az ? other : en;
  $('lang').textContent = az ? 'English' : 'Azərbaycanca';
  if ($('password').type === 'text') $('reveal').textContent = az ? 'Gizlət' : 'Hide';
}
$('lang').onclick = () => { az = !az; localStorage.setItem('tablo-language', az ? 'az' : 'en'); show(); };
$('reveal').onclick = () => {
  const visible = $('password').type === 'password';
  $('password').type = visible ? 'text' : 'password';
  $('reveal').setAttribute('aria-pressed', visible);
  show();
  $('password').focus();
};
$('lang').hidden = $('reveal').hidden = false;
show();
</script>
</body>
</html>`;
