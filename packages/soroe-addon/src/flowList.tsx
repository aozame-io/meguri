/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Muted, Select } from '@najimu/ui/preact';
import { indexEntries, navigate } from '@soroe/soroe/preview-api';
import { writeDiagram, type Diagram } from 'meguri/preact';
import type { TargetedMouseEvent } from 'preact';

import { entriesIn, entryIn, isEntry, textIn, type Entry } from './json';
import { storyNamed } from './storyName';
import { withStory } from './withStory';
import type { FlowWords } from './words';

import s from './flowEditor.module.css';

/** Shows the story in the catalog. With a key held, or without the catalog around it, it is a link like others. */
function open(event: TargetedMouseEvent<HTMLAnchorElement>, storyId: string): void {
  const { metaKey, ctrlKey, shiftKey } = event;
  if (metaKey || ctrlKey || shiftKey || globalThis.parent === globalThis.window) return;
  event.preventDefault();
  navigate({ storyId });
}

type FlowListProps = {
  diagram: Diagram;
  words: FlowWords;
  onPick: ((diagram: Diagram) => void) | undefined;
};
/** Every screen with its story and where it leads, in words: for screen readers, and for a flow too large for the eyes. */
export function FlowList({ diagram, words, onPick }: FlowListProps) {
  const written: unknown = JSON.parse(writeDiagram(diagram));
  const file: Entry = isEntry(written) ? written : {};
  const [nodes, edges] = [entriesIn(file, 'nodes'), entriesIn(file, 'edges')];
  const names = new Map(
    indexEntries().flatMap(({ type, id, name }) => (type === 'story' ? [[id, name]] : [])),
  );
  const labels = new Map(
    nodes.map((node) => [textIn(node, 'id'), textIn(entryIn(node, 'data'), 'label')]),
  );
  if (nodes.length === 0) return null;
  const screen = (node: Entry) => {
    const id = textIn(node, 'id');
    const data = entryIn(node, 'data');
    const label = textIn(data, 'label');
    const stories = entriesIn(data, 'stories');
    const shown = textIn(stories[0], 'id');
    const story = storyNamed(shown).id;
    const reason =
      textIn(data, 'kind') === 'decision'
        ? ''
        : shown === ''
          ? textIn(data, 'noStoryReason') || words.noStory
          : names.has(story)
            ? ''
            : words.unknownStory(story);
    return (
      <li key={id} className={s['screen']}>
        {names.has(story) ? (
          <a href={`./?path=/story/${story}`} target="_top" onClick={(event) => open(event, story)}>
            {label}
          </a>
        ) : (
          label
        )}{' '}
        {reason === '' ? null : <Muted>{reason}</Muted>}
        {onPick === undefined || stories.length < 2 ? null : (
          <Select
            aria-label={words.storyOf(label)}
            value={shown}
            onChange={(event) => onPick(withStory(diagram, id, event.currentTarget.value))}
          >
            {stories
              .map((one) => ({ name: textIn(one, 'id'), title: textIn(one, 'label') }))
              .toSorted((a, b) => a.name.localeCompare(b.name))
              .map(({ name, title }) => (
                <option key={name} value={name}>
                  {title || (names.get(name) ?? name)}
                </option>
              ))}
          </Select>
        )}
        <ul>
          {edges
            .filter((edge) => textIn(edge, 'source') === id)
            .map((edge) => (
              <li key={textIn(edge, 'id')}>
                {words.move(labels.get(textIn(edge, 'target')) ?? '', textIn(edge, 'label'))}
              </li>
            ))}
        </ul>
      </li>
    );
  };
  return (
    <details className={s['list']}>
      <summary>{words.list}</summary>
      <ul>{nodes.map(screen)}</ul>
    </details>
  );
}
