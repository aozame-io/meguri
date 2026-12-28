/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A picture for each part and each step. */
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
  PlayIcon,
  PointerIcon,
  SaveIcon,
  SquareCheckIcon,
  TableIcon,
  TypeIcon,
  UserIcon,
} from '@najimu/icons/preact';
import type { ComponentChildren } from 'preact';

export const ICONS: Readonly<Record<string, ComponentChildren>> = {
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
  tree: <BuildingIcon />,
  request: <PlayIcon />,
  approval: <CircleCheckIcon />,
  condition: <GitBranchIcon />,
  save: <SaveIcon />,
  end: <FlagIcon />,
};
