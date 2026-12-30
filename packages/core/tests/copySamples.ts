/** The files of a small catalog as a build leaves them in a folder, with every way in which such files name each other. */
import { FILES } from './catalogSamples';

const DOT = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="7"><path d="M0 0h12v7H0z"/></svg>`;

const PAGE = `<!doctype html><html lang="en"><head><title>Preview</title>
<script>globalThis.first = location.search;</script>
<link rel="stylesheet" crossorigin href="./assets/main.css">
<link rel="modulepreload" crossorigin href="./assets/shared.js">
<script type="module" crossorigin src="./assets/main.js"></script></head>
<body><img id="written" src="dot%201.svg" alt=""><div id="storybook-root"></div></body></html>`;

/** Tells the page around it what it found, since that page cannot look into it. */
const MAIN = `import{name as n}from"./shared.js";export*from'./shared.js';
const trying=async(f)=>{try{return await f()}catch(e){return "no: "+e.name}};
const loaded=(kind,set)=>new Promise((done)=>{const e=document.createElement(kind);e.onload=()=>done(e);e.onerror=()=>{};set(e);document.body.append(e)});
const wide=async(src)=>(await loaded("img",(e)=>{e.src=src})).naturalWidth;
history.replaceState({},"",location.pathname+location.search+"&seen=1");
localStorage.setItem("a",1);
const style=await loaded("link",(e)=>{e.rel="stylesheet";e.href=new URL("late.css",import.meta.url).href});
const root=document.querySelector("#storybook-root");
parent.postMessage({told:{
  name:n,
  late:(await import(\`./late.js\`)).default(),
  first:globalThis.first,
  query:Object.fromEntries(new URLSearchParams(location.search)),
  beside:await wide(new URL("../dot 1.svg",import.meta.url).href),
  byName:await wide("dot%201.svg"),
  inPage:document.querySelector("#written").naturalWidth,
  color:getComputedStyle(root).color,
  size:getComputedStyle(root).fontSize,
  background:getComputedStyle(root).backgroundImage.slice(0,40),
  index:await trying(async()=>(await(await fetch("./index.json")).json()).v),
  gone:(await fetch("./gone.json")).status,
  route:((location)=>location.pathname+document.location.pathname)({pathname:"/own"}),
  kept:localStorage.getItem("a"),
  origin:self.origin,
  around:await trying(()=>parent.document.title),
  database:await trying(()=>new Promise((d,f)=>{const r=indexedDB.open("secret");r.onsuccess=()=>d("open");r.onerror=()=>f(r.error)})),
  cookie:await trying(()=>document.cookie),
}},"*");
parent.postMessage(JSON.stringify({context:"iframe.resize",width:120,height:44}),"*");
`;

export const BUILT: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(FILES).map(([path, file]) => [path, JSON.stringify(file)] as const),
  ),
  'index.html': '<!doctype html><title>Our &amp; parts</title>',
  'iframe.html': PAGE,
  'dot 1.svg': DOT,
  'assets/main.js': MAIN,
  'assets/main.js.map': '{}',
  // Two files that need each other
  'assets/shared.js': `import{end}from"./late.js";export const name="shared";export const all=()=>name+end;`,
  'assets/late.js': `import{name}from"./shared.js";export const end="!";export default()=>"late and "+name;`,
  'assets/main.css': `#storybook-root{color:rgb(1,2,3);background:url("../dot%201.svg")}`,
  'assets/late.css': '#storybook-root{font-size:33px}',
};
export const inFolder = (
  folder: string,
  files: Readonly<Record<string, string>> = BUILT,
): Map<string, Blob> =>
  new Map(Object.entries(files).map(([path, text]) => [folder + path, new Blob([text])]));
