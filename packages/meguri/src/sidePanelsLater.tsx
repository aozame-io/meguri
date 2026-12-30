/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { cx } from './cx';
import type { SidePanelsProps } from './sidePanels';
import { useLater } from './useLater';

import s from './diagram.module.css';

const panelsLater = () => import('./sidePanels');

/**
 * What stands on the right of the drawing. It is a tenth of the editor, and is loaded once the drawing is there: until
 * then its place is kept, so that the drawing does not move.
 */
export function SidePanelsLater(props: SidePanelsProps) {
  const parts = useLater(panelsLater);
  if (parts !== undefined) return <parts.SidePanels {...props} />;
  const { format, inspect, text, comments } = props.panels;
  const canEdit = props.props.readOnly !== true;
  return (canEdit && (format || text)) || inspect || comments ? (
    <div className={cx(s['format'], canEdit && text && s['wide'])} aria-hidden="true" />
  ) : null;
}
