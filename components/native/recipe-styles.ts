// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = `
:root{--background:#FBEDEF;--surface:#FFFFFF;--surface-alt:#F6DDE3;--text:#4A2130;--accent:#8F1D3E;--on-accent:#FFFFFF;--secondary:#C9365B;--muted:#7D4A57;--line:#E8C6CF;--radius:16px;--radius-control:10px;--color-danger:#A62B2B}
html{background:var(--background);color:var(--text);font-family:'Hanken Grotesk','Segoe UI',system-ui,sans-serif;line-height:1.55}
h1,h2,h3{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-0.01em;text-wrap:balance}
p{text-wrap:pretty}
a{color:inherit;text-decoration-thickness:2px;text-underline-offset:3px}
a:hover{color:var(--secondary)}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:6px}
.ss-tool{background:var(--surface);border:0;border-radius:var(--radius);box-shadow:none}
.ss-drop{background:var(--surface-alt);border:1.5px dashed var(--line);border-radius:12px;transition:border-color .2s ease-in-out,background-color .2s ease-in-out}
.ss-drop:hover{border-color:var(--accent)}
.ss-drop.is-over,.ss-drop.dragover{border-style:solid;border-color:var(--accent);background:#F0C9D3}
.text-btn{appearance:none;background:none;border:0;color:var(--text);font:inherit;text-decoration:underline;padding:.35rem 0;cursor:pointer;transition:background-color .15s ease-in-out,color .15s ease-in-out}
.text-btn:hover{color:var(--secondary);background:var(--surface-alt);border-radius:6px}
.text-btn:active{color:var(--accent);background:#F0C9D3;border-radius:6px}
button.ss-primary{background:var(--accent);color:var(--on-accent);border:0;border-radius:var(--radius-control);box-shadow:none;font-weight:600;transition:background-color .15s ease-in-out,transform .15s ease-in-out}
button.ss-primary:hover{background:#B3244E}
button.ss-primary:active{background:#721732;transform:scale(.97)}
button.ss-primary[aria-disabled="true"],button.ss-primary:disabled{background:#E7C7CF;border:0;color:#6B3542;opacity:1;cursor:not-allowed}
[role=alert]{color:var(--color-danger)}
input[type=range]{appearance:none;background:transparent;accent-color:var(--accent)}
input[type=range]::-webkit-slider-runnable-track{height:6px;background:var(--surface-alt);border:1px solid var(--line);border-radius:6px}
input[type=range]::-webkit-slider-thumb{appearance:none;width:22px;height:22px;margin-top:-9px;background:var(--accent);border:2px solid var(--surface);border-radius:50%}
input[type=range]:hover::-webkit-slider-thumb{background:#B3244E}
.seam{color:var(--secondary)}
[data-state=success] [data-tool-output]{animation:result-in .2s ease-out}
@keyframes result-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
