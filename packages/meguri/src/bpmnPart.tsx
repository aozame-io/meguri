/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import {
  GATEWAY_KINDS,
  type GatewayKind,
  isBpmn,
  numberFor,
  type Params,
  paramsFor,
  patched,
  wordIn,
  type WordParam,
} from '@meguri-dev/core/internal';

import { Choice, Heading } from '#najimu-ui';

import { FOOT_MARKS } from './bpmnWords';
import { ChooseRow } from './fields';
import type { SomeProps } from './formatParts';

import s from './panel.module.css';

const isKind = (name: string): name is GatewayKind => Object.hasOwn(GATEWAY_KINDS, name);
/** Which kind a gateway is, as the list of them has it. */
function kindOf(params: Params): string {
  const [type, outline] = [wordIn(params, 'gwType') ?? 'none', wordIn(params, 'outline') ?? 'none'];
  if (type !== 'none') return type;
  const symbol = wordIn(params, 'symbol') ?? 'none';
  if (symbol.endsWith('Gw')) return symbol.slice(0, -2);
  return outline === 'none' ? 'exclusive' : outline === 'end' ? 'inclusive' : 'event';
}

/** The signs on the shapes of BPMN. */
export function BpmnPart({ editor, words, ids, shape }: SomeProps & { shape: Shape }) {
  if (!isBpmn(shape.shape)) return null;
  const { params } = shape;
  const set = (change: Params): void => {
    editor.edit((page) =>
      patched(page, ids, (thing) =>
        thing.kind === 'shape' && thing.shape === shape.shape
          ? { ...thing, params: { ...thing.params, ...change } }
          : thing,
      ),
    );
  };
  const choose = (
    name: WordParam,
    label: string,
    names: Readonly<Record<string, string>>,
    standard: string,
  ) => (
    <ChooseRow
      label={label}
      value={wordIn(params, name) ?? standard}
      options={Object.entries(names)}
      onChange={(to) => {
        set({ [name]: numberFor(name, to) });
      }}
    />
  );
  const check = (name: string, label: string) => (
    <Choice
      key={name}
      type="checkbox"
      checked={params[name] === 1}
      onChange={(on: boolean) => set({ [name]: on ? 1 : 0 })}
    >
      {label}
    </Choice>
  );
  return (
    <section className={s['part']} aria-label="BPMN">
      <Heading level={3} className={s['title']}>
        BPMN
      </Heading>
      {shape.shape === 'bpmnEvent' ? (
        <>
          {choose('outline', words.eventAt, words.eventsAt, 'standard')}
          {choose('symbol', words.eventSign, words.eventSigns, 'general')}
        </>
      ) : null}
      {shape.shape === 'bpmnTask' ? (
        <>
          {choose('taskMarker', words.taskKind, words.taskKinds, 'abstract')}
          {choose('bpmnShapeType', words.taskEdge, words.taskEdges, 'none')}
          <div className={s['checks']}>
            {FOOT_MARKS.map((name) => check(name, words.taskMarks[name]))}
          </div>
        </>
      ) : null}
      {shape.shape === 'bpmnGateway' ? (
        <ChooseRow
          label={words.gatewayKind}
          value={kindOf(params)}
          options={Object.entries(words.gatewayKinds)}
          onChange={(to) => {
            if (isKind(to)) set(paramsFor(GATEWAY_KINDS[to]));
          }}
        />
      ) : null}
      {shape.shape === 'bpmnData' ? (
        <>
          {choose('bpmnTransferType', words.dataWay, words.dataWays, 'none')}
          <div className={s['checks']}>{check('isCollection', words.dataMany)}</div>
        </>
      ) : null}
      {shape.shape === 'bpmnConversation' ? (
        <div className={s['checks']}>{check('isLoopSub', words.taskMarks.isLoopSub)}</div>
      ) : null}
    </section>
  );
}
