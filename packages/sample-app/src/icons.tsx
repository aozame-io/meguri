/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A picture for each part and each step. */
import {
  AlignLeftIcon,
  BuildingIcon,
  CalendarIcon,
  ChartBarIcon,
  ClockIcon,
  DatabaseIcon,
  FlagIcon,
  GaugeIcon,
  GitBranchIcon,
  GridIcon,
  HashIcon,
  PencilIcon,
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
  cards: <GridIcon />,
  tree: <BuildingIcon />,
  request: <PlayIcon />,
  condition: <GitBranchIcon />,
  save: <SaveIcon />,
  update: <PencilIcon />,
  wait: <PointerIcon />,
  end: <FlagIcon />,
};
