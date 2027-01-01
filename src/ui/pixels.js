// Each unit is one logical pixel. Keep silhouettes legible at phone scale.
const glyphs = {
  terminal: "M2 3h2v2H2zm2 2h2v2H4zm2 2h2v2H6zM4 9h2v2H4zm-2 2h2v2H2zm6 0h6v2H8z",
  data: "M4 2h8v1h2v10h-2v1H4v-1H2V3h2zm0 3v2h8V5zm0 4v2h8V9z",
  web: "M1 2h14v12H1zm2 4v6h10V6zm0-3v1h2V3zm4 0v1h2V3z",
  java: "M5 1h2v3H5zm4 1h2v3H9zM2 6h12v5h-3v2H4v-2H2zm9 1v3h2V7zM1 14h13v1H1z",
  check: "M1 8h2v2H1zm2 2h2v2H3zm2 2h2v2H5zm2-2h2v2H7zm2-2h2v2H9zm2-2h2v2h-2zm2-2h2v2h-2z",
  star: "M7 0h2v3h2v2h5v2h-2v2h-2v3h1v3h-3v-2H6v2H3v-3h1V9H2V7H0V5h5V3h2z",
  boss: "M0 1h2v3h2v2h1V4h6v2h1V4h2V1h2v6h-2v5h-3v2H5v-2H2V7H0zm4 7v2h3V8zm5 0v2h3V8zm-2 4v1h2v-1z",
  cup: "M3 1h10v2h3v6h-4v2h-2v2h3v2H3v-2h3v-2H4V9H0V3h3zm0 4H1v2h2zm10 0v2h2V5z",
};
export function pixel(name) {
  return `<svg class="pixel" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${glyphs[name]}"/></svg>`;
}
export function desk(id) {
  const glyph = ["terminal","java","data","java","terminal","data","data","web","web","data","check","terminal","web"][+id.slice(1)];
  return `<svg class="pixel-desk" aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 86 48">
    <path fill="#49515f" d="M0 40h86v2H0zm5 4h33v1H5zm60 0h16v1H65z"/>
    <path fill="#89caa9" d="M6 15h2v-2h1v2h2v1H9v2H8v-2H6zm60-9h2V4h1v2h2v1h-2v2h-1V7h-2z"/>
    <path fill="#16202a" d="M22 2h32v2h6v25h-2v2h5v9H17v-9h3V4h2z"/>
    <path fill="#b56444" d="M43 5h15v24H43zm7 28h11v6H50z"/>
    <path fill="#ffad6b" d="M22 4h29v25H22zm-3 28h34v7H19z"/>
    <path fill="#ffdfac" d="M22 4h29v2H22zm-3 28h34v1H19zm4 2h3v2h-3z"/>
    <path fill="#734537" d="M54 8h4v1h-4zm0 3h4v1h-4zm0 3h4v1h-4zM40 35h10v2H40zm4-9h5v1h-5z"/>
    <path fill="#25353d" d="M25 8h23v16H25z"/><path fill="#a4efc2" transform="translate(28 8)" fill-rule="evenodd" d="${glyphs[glyph]}"/>
    <path fill="#e6dac0" d="M25 41h29v2h3v3H22v-3h3zM5 31h9v8H5zm9 1h3v5h-3v-1h2v-3h-2z"/>
    <path fill="#87786e" d="M26 42h2v1h-2zm4 0h2v1h-2zm4 0h2v1h-2zm4 0h2v1h-2zm4 0h2v1h-2zm4 0h2v1h-2zm4 0h2v1h-2zm-17 2h12v1H33z"/>
    <path fill="#97a8b6" d="M7 25h1v4H7zm1-3h1v3H8zm3 5h1v2h-1zm-1-3h1v3h-1z"/>
    <path fill="#568b79" d="M72 31V19h3v12zm3-8v-5h3v-3h5v6h-3v2zM62 19h6v3h4v6h-6v-3h-4z"/>
    <path fill="#96d9ad" d="M68 11h4v3h3v7h-4v-4h-3zm8 14h3v-2h5v4h-3v2h-5z"/>
    <path fill="#d58655" d="M67 30h13v3h-2v6h-9v-6h-2z"/><path fill="#ffc480" d="M67 30h13v2H67zm3 4h2v4h-2z"/>
  </svg>`;
}
