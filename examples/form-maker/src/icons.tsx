/** A picture for each part, by its name. */
import {
  CalendarIcon,
  ChevronsUpDownIcon,
  CircleIcon,
  ClockIcon,
  FilePlusIcon,
  GaugeIcon,
  HashIcon,
  ListChecksIcon,
  MailIcon,
  PhoneIcon,
  SquareCheckIcon,
  AlignLeftIcon,
  TypeIcon,
  MinusIcon,
} from '@najimu/icons/react';
import type { ReactElement } from 'react';

export const ICONS: Readonly<Record<string, ReactElement>> = {
  text: <MinusIcon />,
  long: <AlignLeftIcon />,
  number: <HashIcon />,
  date: <CalendarIcon />,
  time: <ClockIcon />,
  email: <MailIcon />,
  phone: <PhoneIcon />,
  list: <ChevronsUpDownIcon />,
  one: <CircleIcon />,
  many: <ListChecksIcon />,
  scale: <GaugeIcon />,
  yes: <SquareCheckIcon />,
  heading: <TypeIcon />,
  page: <FilePlusIcon />,
};
