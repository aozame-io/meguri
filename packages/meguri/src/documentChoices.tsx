/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { DocumentKind } from '@meguri-dev/core/later';

import { FormField, Select } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import type { DiagramWords } from './words';

import s from './document.module.css';

type ChoicesProps = {
  kinds: readonly DocumentKind[];
  kind: DocumentKind;
  /** Missing for a document that is there: it stays in its form. */
  isMdx: boolean | undefined;
  words: DiagramWords;
  onKind: (kind: DocumentKind) => void;
  onMdx: (isMdx: boolean) => void;
};
/** Which document is made, and in which form. */
export function DocumentChoices({ kinds, kind, isMdx, words, onKind, onMdx }: ChoicesProps) {
  return (
    <div className={s['choices']}>
      <FormField label={words.toDocumentKind}>
        {(control) => (
          <Select
            {...control}
            value={kind}
            onChange={(event: FieldEvent) => {
              const next = kinds.find((one) => one === valueOf(event));
              if (next !== undefined) onKind(next);
            }}
          >
            {kinds.map((one) => (
              <option key={one} value={one}>
                {words.toDocumentKinds[one]}
              </option>
            ))}
          </Select>
        )}
      </FormField>
      {isMdx === undefined ? null : (
        <FormField label={words.toDocumentForm}>
          {(control) => (
            <Select
              {...control}
              value={isMdx ? 'mdx' : 'md'}
              onChange={(event: FieldEvent) => onMdx(valueOf(event) === 'mdx')}
            >
              <option value="md">Markdown</option>
              <option value="mdx">MDX</option>
            </Select>
          )}
        </FormField>
      )}
    </div>
  );
}
