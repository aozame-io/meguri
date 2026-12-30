/** A sign in a font from a site that nobody has allowed: it is asked for, and drawn in another one until then. */
import { readDrawio, type Diagram } from 'meguri/preact';

const FONT = `fontFamily=Yusei Magic;fontSource=${encodeURIComponent('https://fonts.example.com/css?family=Yusei+Magic')};`;

export const webFont: Diagram = await readDrawio(
  `<mxfile><diagram id="w" name="Sign"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="sign" value="Open today" style="rounded=1;html=1;fontSize=28;fillColor=#fff4d6;strokeColor=#b58a2a;${FONT}" vertex="1" parent="1"><mxGeometry x="60" y="60" width="260" height="110" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
