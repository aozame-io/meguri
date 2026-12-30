/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { MarkedToken, Token, Tokens } from 'marked';

import type { Pictures } from './documentPictures';
import { askIn, isMark } from './drawnMarks';
import { keyed } from './keyed';
import type { MdxToken } from './mdx';

import s from './document.module.css';

type ViewProps = { tokens: readonly Token[]; pictures: Pictures };

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;
/** No other address is gone to: `javascript:` would run in the app. */
const isSafe = (href: string): boolean => /^(?:https?:|mailto:)/iu.test(href);
/** Without extensions there are no other kinds. */
const isKnown = (token: Token): token is MarkedToken => token.type !== 'generic';
/** Only the type comes from `mdx.ts`: a file of Markdown never needs what reads MDX. */
const isMdx = (token: Token): token is MdxToken => token.type === 'mdx';
const signsIn = (text: string): string =>
  text.includes('&')
    ? new DOMParser().parseFromString(text.replaceAll('<', '&lt;'), 'text/html').body.textContent
    : text;

function Code({
  token: { text, lang = '' },
  pictures,
}: {
  token: Tokens.Code;
  pictures: Pictures;
}) {
  const picture = /^mermaid\b/iu.test(lang) ? pictures.get(text.trim()) : undefined;
  return picture === undefined ? (
    <pre className={s['code']}>
      <code>{text}</code>
    </pre>
  ) : (
    <img className={s['picture']} src={picture.address} alt={picture.name} />
  );
}
function Items({ token, pictures }: { token: Tokens.List; pictures: Pictures }) {
  const items = keyed(token.items, ({ raw }) => raw).map(([key, item]) => (
    <li key={key}>
      <MarkdownView tokens={item.tokens} pictures={pictures} />
    </li>
  ));
  return token.ordered ? (
    <ol start={token.start === '' ? 1 : token.start}>{items}</ol>
  ) : (
    <ul>{items}</ul>
  );
}
function Table({ token, pictures }: { token: Tokens.Table; pictures: Pictures }) {
  return (
    <table className={s['table']}>
      <thead>
        <tr>
          {keyed(token.header, ({ text }) => text).map(([key, cell]) => (
            <th key={key} scope="col">
              <MarkdownView tokens={cell.tokens} pictures={pictures} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {keyed(token.rows, (row) => row.map(({ text }) => text).join('|')).map(([name, row]) => (
          <tr key={name}>
            {keyed(row, ({ text }) => text).map(([key, cell]) => (
              <td key={key}>
                <MarkdownView tokens={cell.tokens} pictures={pictures} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function One({ token, pictures }: { token: Token; pictures: Pictures }) {
  if (isMdx(token) || token.type === 'html') {
    if (isMark(token.raw)) return null;
    const ask = askIn(token.raw);
    if (ask !== undefined) return <p className={s['ask']}>{ask}</p>;
  }
  // Never run, and never as elements: the file can be from anybody
  if (isMdx(token)) return <code className={s['component']}>{token.text}</code>;
  if (!isKnown(token)) return null;
  const inner = (tokens: readonly Token[] = []) => (
    <MarkdownView tokens={tokens} pictures={pictures} />
  );
  switch (token.type) {
    case 'heading': {
      const Heading = HEADINGS[token.depth - 1] ?? 'h6';
      return <Heading>{inner(token.tokens)}</Heading>;
    }
    case 'paragraph': {
      return <p>{inner(token.tokens)}</p>;
    }
    case 'blockquote': {
      return <blockquote>{inner(token.tokens)}</blockquote>;
    }
    case 'code': {
      return <Code token={token} pictures={pictures} />;
    }
    case 'list': {
      return <Items token={token} pictures={pictures} />;
    }
    case 'table': {
      return <Table token={token} pictures={pictures} />;
    }
    case 'hr': {
      return <hr />;
    }
    case 'br': {
      return <br />;
    }
    case 'strong': {
      return <strong>{inner(token.tokens)}</strong>;
    }
    case 'em': {
      return <em>{inner(token.tokens)}</em>;
    }
    case 'del': {
      return <del>{inner(token.tokens)}</del>;
    }
    case 'codespan': {
      return <code>{token.text}</code>;
    }
    case 'checkbox': {
      return <span data-check="">{token.checked ? '☑ ' : '☐ '}</span>;
    }
    case 'link': {
      if (!isSafe(token.href)) return <u>{inner(token.tokens)}</u>;
      return (
        <a href={token.href} target="_blank" rel="noreferrer">
          {inner(token.tokens)}
        </a>
      );
    }
    case 'image': {
      const own = pictures.get(token.href);
      if (own !== undefined)
        return <img className={s['picture']} src={own.address} alt={own.name} />;
      // It lies beside the file, where the app may not look, or somewhere that would learn who reads this
      return <span className={s['missing']}>{token.text === '' ? token.href : token.text}</span>;
    }
    case 'html': {
      // Never as elements: the file can be from anybody
      return <code>{token.text}</code>;
    }
    case 'text': {
      return token.tokens === undefined ? <>{signsIn(token.text)}</> : inner(token.tokens);
    }
    case 'escape': {
      return <>{signsIn(token.text)}</>;
    }
    case 'space':
    case 'def':
    case 'list_item': {
      break;
    }
  }
  return null;
}

/** A text of Markdown as it is read, with its diagrams as pictures. */
export function MarkdownView({ tokens, pictures }: ViewProps) {
  return (
    <>
      {keyed(tokens, ({ raw }) => raw).map(([key, token]) => (
        <One key={key} token={token} pictures={pictures} />
      ))}
    </>
  );
}
