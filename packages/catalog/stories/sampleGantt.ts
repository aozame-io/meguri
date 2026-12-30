/** A Gantt chart of Mermaid, which keeps its text. */
import { readDiagram } from 'meguri/preact';

export const gantt = await readDiagram(`gantt
  title Opening the greenhouse
  dateFormat YYYY-MM-DD
  axisFormat %m/%d
  excludes weekends
  section Build
    Clear the ground   :done, ground, 2027-03-01, 4d
    Set up the frame   :active, frame, after ground, 6d
    Put in the glass   :crit, glass, after frame, 5d
  section Grow
    Order seeds        :seeds, 2027-03-08, 2d
    Sow                :sow, after seeds glass, 3d
  section Open
    Invite the street  :after glass, 4d
    Open day           :milestone, after sow, 0d`);
