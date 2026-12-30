/** A file of CSV with sums in it: what a bakery sold in a week. */
import { readDiagram } from 'meguri/preact';

export const sales = await readDiagram(
  `Item,Price,Mon,Tue,Wed,Thu,Fri,Sold,Income
Rye bread,4.20,31,28,35,30,44,=SUM(C2:G2),=B2*H2
Baguette,2.10,52,47,49,55,71,=SUM(C3:G3),=B3*H3
Croissant,1.80,64,58,60,66,90,=SUM(C4:G4),=B4*H4
Cheesecake,3.90,12,9,14,11,25,=SUM(C5:G5),=B5*H5
Coffee,2.50,88,92,85,97,120,=SUM(C6:G6),=B6*H6
Total,,=SUM(C2:C6),=SUM(D2:D6),=SUM(E2:E6),=SUM(F2:F6),=SUM(G2:G6),=SUM(H2:H6),=SUM(I2:I6)
`,
  { name: 'sales.csv' },
);
