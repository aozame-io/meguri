/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What a button of a board does: which flow it begins, or with which of its steps one goes on. */
import { Button } from '@najimu/ui/preact';
import { workflowOf, type StepData } from 'meguri/preact';

import { OneOf } from './oneOf';
import type { PartProps } from './part';
import type { Made } from './partSettings';
import { awaitedIn, startsIn } from './waits';
import { CHOOSE, say } from './words';

type Props = Pick<PartProps, 'go'> &
  Pick<Made, 'onFlow'> & {
    data: StepData;
    flows: PartProps['kept']['flows'];
    onChange: (data: Readonly<Record<string, string | undefined>>) => void;
  };
export function PressSettings({ data, flows, onFlow, go, onChange }: Props) {
  const { flow = '', answer = '' } = data;
  const { [flow]: own } = flows;
  const way = own && workflowOf(own.drawing);
  const starts = way === undefined ? [] : startsIn(way);
  const awaited = way === undefined ? [] : awaitedIn(way);
  const all = [...new Set([...starts, ...awaited])];
  const choose = (next: string | undefined): void => onChange({ flow: next, answer: undefined });
  return (
    <>
      <OneOf
        label={say('Flow that a press begins or goes on with', '押したときに動かすフロー')}
        value={flow}
        options={[
          ['', CHOOSE],
          ...Object.entries(flows).map(([id, { name }]) => [id, name] as const),
        ]}
        onChoose={choose}
      />
      {(all.length > 0 || answer !== '') && (
        <OneOf
          label={say('Which button of the flow it is', 'フローのどのボタンか')}
          value={answer}
          options={[
            ['', starts.length === 0 ? say('It begins the flow', 'フローを始める') : CHOOSE],
            ...(answer === '' || all.includes(answer) ? all : [answer, ...all]).map(
              (one) =>
                [
                  one,
                  starts.includes(one)
                    ? say(`Begins with “${one}”`, `「${one}」で始める`)
                    : say(`Goes on with “${one}”`, `待っているデータを「${one}」で進める`),
                ] as const,
            ),
          ]}
          onChoose={(next) => onChange({ answer: next === '' ? undefined : next })}
        />
      )}
      {own === undefined ? (
        <>
          <Button onClick={() => choose(onFlow(true))}>
            {say('Make a flow that saves in the DB', 'DB に保存するフローを作る')}
          </Button>
          <Button onClick={() => choose(onFlow(false))}>
            {say('Make a flow', 'フローだけを作る')}
          </Button>
        </>
      ) : (
        <Button onClick={() => go({ part: 'flow', id: flow, view: 'edit' })}>
          {say('Open the flow', 'このフローを開く')}
        </Button>
      )}
    </>
  );
}
