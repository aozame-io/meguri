/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A part as it will be on the board. It is only looked at. */
import { Button, Muted } from '@najimu/ui/preact';
import type { FormField } from 'meguri/preact';

import { Field } from './field';
import { BUTTON, fieldOf, isShown } from './form';
import type { PartProps } from './part';
import { Shown } from './shown';
import { isFor } from './user';
import { say } from './words';

type Props = Pick<PartProps, 'library' | 'kept' | 'user'> & {
  part: FormField;
  /** The button that stands out. */
  isFirst: boolean;
};
export function PartView({ library, kept, user, part, isFirst }: Props) {
  const { kind, text, data } = part;
  const field = fieldOf(part);
  // Pale, if who uses the app will not see it
  const isSeen = isFor(kept.organization, user, data['for']);
  return (
    <div className={isSeen ? 'asked' : 'asked unseen'} inert>
      {isShown(part) && <Shown part={part} library={library} kept={kept} user={user} />}
      {field !== undefined && (
        <Field field={field} title={text} value={field.first} choices={library.choicesOf(field)} />
      )}
      {kind === BUTTON && (
        <div className="bound">
          <Button {...(isFirst && { tone: 'primary' })}>{text}</Button>
          {/* Which flow each of them begins is seen without opening its settings */}
          <Muted>
            {`→ ${kept.flows[data['flow'] ?? '']?.name ?? say('no flow yet', 'フローは未設定')}`}
          </Muted>
        </div>
      )}
    </div>
  );
}
