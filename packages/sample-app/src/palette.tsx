/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What can be put on a drawing, each with a picture: beside it, and above it on a phone. */
import {
  AlignLeftIcon,
  BuildingIcon,
  CalendarIcon,
  ChartBarIcon,
  CircleCheckIcon,
  ClockIcon,
  DatabaseIcon,
  FlagIcon,
  GaugeIcon,
  GitBranchIcon,
  HashIcon,
  LayoutIcon,
  ListChecksIcon,
  PlayIcon,
  PointerIcon,
  SaveIcon,
  SquareCheckIcon,
  TableIcon,
  TypeIcon,
  UserIcon,
  UsersIcon,
} from '@najimu/icons/preact';
import { StepButton, type Canvas, type StepKind } from 'meguri/preact';
import type { ComponentChildren } from 'preact';

const ICONS: Readonly<Record<string, ComponentChildren>> = {
  text: <TypeIcon />,
  long: <AlignLeftIcon />,
  number: <HashIcon />,
  date: <CalendarIcon />,
  time: <ClockIcon />,
  yesNo: <SquareCheckIcon />,
  choice: <DatabaseIcon />,
  name: <UserIcon />,
  button: <PointerIcon />,
  stat: <GaugeIcon />,
  chart: <ChartBarIcon />,
  rows: <TableIcon />,
  runs: <ListChecksIcon />,
  boards: <LayoutIcon />,
  orgChart: <BuildingIcon />,
  people: <UsersIcon />,
  request: <PlayIcon />,
  approval: <CircleCheckIcon />,
  condition: <GitBranchIcon />,
  save: <SaveIcon />,
  end: <FlagIcon />,
};

type Props = { canvas: Canvas; kinds: readonly StepKind[] };
export function Palette({ canvas, kinds }: Props) {
  return (
    <div className="list">
      {kinds.map(({ name, title }) => (
        <StepButton key={name} canvas={canvas} kind={name} className="new">
          {ICONS[name]}
          {title}
        </StepButton>
      ))}
    </div>
  );
}
