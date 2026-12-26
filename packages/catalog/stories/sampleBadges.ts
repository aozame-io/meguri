/** A drawing with a picture made of forms, that can be turned into shapes. */
import { readDrawio, type Diagram } from 'meguri/preact';

const LEAF = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#e3f4e8"/><stop offset="1" stop-color="#b5dfc2"/></linearGradient></defs><rect x="3" y="3" width="114" height="114" rx="24" fill="url(#g)" stroke="#2f7d4f" stroke-width="3"/><path d="M30 86C26 48 52 28 92 28C94 68 72 94 30 86Z" fill="#3f9d63"/><path d="M26 96C40 70 56 54 78 42" fill="none" stroke="#1f5a37" stroke-width="4" stroke-linecap="round"/></svg>`;
// Without `;base64`, which would end the word in the style of a cell
const PICTURE = `data:image/svg+xml,${btoa(LEAF)}`;

export const badges: Diagram = await readDrawio(
  `<mxfile><diagram id="b" name="Badges"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="leaf" value="" style="shape=image;html=1;image=${PICTURE};" vertex="1" parent="1"><mxGeometry x="40" y="60" width="120" height="120" as="geometry"/></mxCell><mxCell id="sign" value="Organic" style="rounded=1;absoluteArcSize=1;arcSize=24;html=1;strokeWidth=3;fontSize=18;fillColor=#fff4d6;strokeColor=#d9a400;" vertex="1" parent="1"><mxGeometry x="360" y="60" width="120" height="120" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
