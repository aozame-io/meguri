/** A picture in front of a star, which can cut it. */
import { readDrawio, type Diagram } from 'meguri/preact';

import { PICTURE } from './samplePictures';

export const masked: Diagram = await readDrawio(
  `<mxfile><diagram id="t" name="Trip"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="star" value="" style="shape=mxgraph.basic.star;html=1;fillColor=#ffd166;strokeColor=none;" vertex="1" parent="1"><mxGeometry x="140" y="60" width="240" height="240" as="geometry"/></mxCell><mxCell id="hills" value="" style="shape=image;html=1;meguriFit=cover;image=${PICTURE};" vertex="1" parent="1"><mxGeometry x="80" y="40" width="390" height="260" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
