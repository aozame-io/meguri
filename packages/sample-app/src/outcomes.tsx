/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What came out of a trial: what stops it, or each value that would be another one. */
import { Button, Heading, Muted, Notice, Table as Grid } from '@najimu/ui/preact';
import { useState } from 'preact/hooks';

import type { Outcome, Trial } from './trial';
import { say } from './words';

/** So many are seen at first. */
const [FEW, MANY] = [10, 200];
const HEADS = [say('No.', '番号'), say('Field', '項目'), say('Before', '前'), say('After', '後')];

const sumOf = ({ cells, added, gone }: Outcome): string =>
  [
    say(`${String(cells.length)} values change`, `${String(cells.length)} か所が変わる`),
    ...(added > 0 ? [say(`${String(added)} new rows`, `${String(added)} 件増える`)] : []),
    ...(gone > 0 ? [say(`${String(gone)} rows are gone`, `${String(gone)} 件消える`)] : []),
  ].join(say(', ', '、'));

function One({ outcome }: { outcome: Outcome }) {
  const [most, setMost] = useState(FEW);
  const { title, cells } = outcome;
  return (
    <section>
      <Heading level={3}>{title}</Heading>
      <Muted>{sumOf(outcome)}</Muted>
      {cells.length > 0 && (
        <Grid label={title}>
          <thead>
            <tr>
              {HEADS.map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.slice(0, most).map(({ row, id, field, was, is }) => (
              <tr key={`${row} ${id}`}>
                <td>{row}</td>
                <td>{field}</td>
                <td>{was}</td>
                <td>{is}</td>
              </tr>
            ))}
          </tbody>
        </Grid>
      )}
      {cells.length > most && (
        <Button quiet onClick={() => setMost(most + MANY)}>
          {say(
            `Show more (${String(cells.length - most)})`,
            `もっと見る（残り ${String(cells.length - most)}）`,
          )}
        </Button>
      )}
    </section>
  );
}

/** What becomes of it when somebody takes it back. */
function Back({ back }: { back: NonNullable<Trial['back']> }) {
  if (back === 'none')
    return (
      <Notice tone="warning">
        {say(
          'Once applied, it cannot be taken back alone, but only with a snapshot. With JavaScript, `down` can say how the data returns.',
          '反映したあと、この変更だけを戻すことはできません（スナップショットからは戻せます）。JavaScript の down に戻し方を書くと、戻せるようになります。',
        )}
      </Notice>
    );
  const { wrong, others } = back;
  if (wrong.length > 0)
    return (
      <Notice tone="warning">
        <p>
          {say('The way back (`down`) does not work yet.', '戻し方（down）は、まだ動きません。')}
        </p>
        <ul>
          {wrong.slice(0, FEW).map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </Notice>
    );
  return (
    <Muted>
      {others === 0
        ? say(
            'Taken back, all data is as before.',
            '戻す処理も試しました。データは元どおりになります。',
          )
        : say(
            `Taken back, ${String(others)} values are not as before.`,
            `戻す処理も試しました。${String(others)} か所は、元と同じにはなりません。`,
          )}
    </Muted>
  );
}

export function Outcomes({ trial: { wrong, outcomes, back } }: { trial: Trial }) {
  const more = String(wrong.length - FEW);
  return (
    <>
      {wrong.length > 0 ? (
        <Notice tone="danger">
          <p>
            {say(
              'It does not work yet. Nothing was changed.',
              'このままでは反映できません。DB は変わっていません。',
            )}
          </p>
          <ul>
            {wrong.slice(0, FEW).map((text) => (
              <li key={text}>{text}</li>
            ))}
            {wrong.length > FEW && <li>{say(`and ${more} more`, `ほか ${more} 件`)}</li>}
          </ul>
        </Notice>
      ) : (
        <Notice tone="success">
          {say(
            'It works on a copy of the data. The DB does not have it yet.',
            'データの写しで試して、うまくいきました。DB にはまだ反映していません。',
          )}
        </Notice>
      )}
      {back !== undefined && <Back back={back} />}
      {outcomes.map((outcome) => (
        <One key={outcome.id} outcome={outcome} />
      ))}
      {wrong.length + outcomes.length === 0 && (
        <Muted>{say('No value changes.', '中のデータは変わりません。')}</Muted>
      )}
    </>
  );
}
