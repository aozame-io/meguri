/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** On top of every page: who uses the app, and how it looks to them. */
import { LanguageIcon, SettingsIcon, UserIcon } from '@najimu/icons/preact';
import {
  ButtonLink,
  Choice,
  ColorSwatches,
  Fieldset,
  FormField,
  Popover,
  SegmentedControl,
} from '@najimu/ui/preact';

import { ACCENTS, THEMES, type Change, type Settings } from './settings';
import type { Member } from './store';
import { lang, say } from './words';

const SETTINGS = say('User and colors', 'ユーザーと色の設定');
const USER = say('User', '使う人');
const ACCENT = say('Accent color', 'アクセントの色');

type Props = {
  members: readonly Member[];
  user: Member | undefined;
  settings: Settings;
  onChange: Change;
  /** Where there is little room, a picture does. */
  isShort: boolean;
};
export function Account({ members, user, settings, onChange, isShort }: Props) {
  const { theme, accent } = settings;
  return (
    <Popover
      label={user?.name ?? SETTINGS}
      {...(user === undefined && { icon: <SettingsIcon /> })}
      {...(user !== undefined && isShort && { icon: <UserIcon /> })}
      title={SETTINGS}
      align="end"
    >
      <div className="account">
        {members.length > 0 && (
          <Fieldset legend={USER}>
            {members.map(({ id, name, title }) => (
              <Choice
                key={id}
                type="radio"
                name="user"
                checked={id === user?.id}
                onChange={() => onChange({ user: id })}
              >
                {title === undefined ? name : say(`${name} (${title})`, `${name}（${title}）`)}
              </Choice>
            ))}
          </Fieldset>
        )}
        <FormField label={say('Brightness', '明るさ')}>
          {() => (
            <SegmentedControl
              label={say('Brightness', '明るさ')}
              items={THEMES}
              value={theme}
              onChange={(next) => onChange({ theme: next })}
            />
          )}
        </FormField>
        <FormField label={ACCENT}>
          {() => (
            <ColorSwatches
              label={ACCENT}
              swatches={ACCENTS}
              value={accent}
              onChange={(next) => onChange({ accent: next })}
            />
          )}
        </FormField>
        <ButtonLink
          quiet
          href={lang === 'ja' ? '?lang=en' : '?lang=ja'}
          lang={lang === 'ja' ? 'en' : 'ja'}
        >
          <LanguageIcon />
          {say('日本語', 'English')}
        </ButtonLink>
      </div>
    </Popover>
  );
}
