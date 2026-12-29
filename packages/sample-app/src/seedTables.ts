/** The tables of the first start, as SQL, and what they are called. */
import { TITLES } from './approvals';
import { RECORD_TITLES, RECORDS, STATE_NAMES } from './normal';
import { say } from './words';

const TABLES = `
CREATE TABLE units (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL,
  parent_id int REFERENCES units (id)
);
CREATE TABLE titles (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL UNIQUE
);
CREATE TABLE members (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL,
  unit_id int REFERENCES units (id),
  title_id int REFERENCES titles (id)
);
CREATE TABLE categories (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL UNIQUE
);
CREATE TABLE states (
  id int PRIMARY KEY,
  name varchar(80) NOT NULL UNIQUE
);
CREATE TABLE expenses (
  id int PRIMARY KEY,
  title varchar(120) NOT NULL,
  member_id int NOT NULL REFERENCES members (id),
  category_id int NOT NULL REFERENCES categories (id),
  amount int NOT NULL,
  spent_on date NOT NULL DEFAULT CURRENT_DATE,
  has_receipt boolean NOT NULL DEFAULT true,
  note text,
  state_id int REFERENCES states (id),
  assigned_title_id int REFERENCES titles (id)
);
CREATE TABLE approvals (
  id int PRIMARY KEY,
  expense_id int NOT NULL REFERENCES expenses (id),
  member_id int REFERENCES members (id),
  state_id int REFERENCES states (id),
  comment text,
  decided_at timestamp
);`;
const NOTES: Readonly<Record<string, string>> = {
  'TABLE units': say('Units', '部署'),
  'COLUMN units.id': say('No.', '番号'),
  'COLUMN units.name': say('Name', '部署名'),
  'COLUMN units.parent_id': say('Part of', '上の部署'),
  'TABLE members': say('Members', '社員'),
  'COLUMN members.id': say('No.', '番号'),
  'COLUMN members.name': say('Name', '名前'),
  'COLUMN members.unit_id': say('Unit', '部署'),
  'COLUMN members.title_id': say('Title', '役職'),
  'TABLE titles': say('Titles', '役職'),
  'COLUMN titles.id': say('No.', '番号'),
  'COLUMN titles.name': say('Title', '役職名'),
  'TABLE categories': say('Categories', '費目'),
  'COLUMN categories.id': say('No.', '番号'),
  'COLUMN categories.name': say('Category', '費目名'),
  'TABLE states': STATE_NAMES.title,
  'COLUMN states.id': say('No.', '番号'),
  'COLUMN states.name': STATE_NAMES.column,
  'TABLE expenses': say('Expenses', '経費'),
  'COLUMN expenses.id': say('No.', '番号'),
  'COLUMN expenses.title': say('What was it for', '件名'),
  'COLUMN expenses.member_id': TITLES.by,
  'COLUMN expenses.category_id': say('Category', '費目'),
  'COLUMN expenses.amount': say('Amount', '金額'),
  'COLUMN expenses.spent_on': say('Day', '使った日'),
  'COLUMN expenses.has_receipt': say('There is a receipt', '領収書がある'),
  'COLUMN expenses.note': say('Anything else', '補足'),
  'COLUMN expenses.state_id': TITLES.state,
  'COLUMN expenses.assigned_title_id': TITLES.turn,
  'TABLE approvals': RECORDS,
  'COLUMN approvals.id': say('No.', '番号'),
  'COLUMN approvals.expense_id': say('Expenses', '経費'),
  'COLUMN approvals.member_id': RECORD_TITLES.by,
  'COLUMN approvals.state_id': RECORD_TITLES.result,
  'COLUMN approvals.comment': RECORD_TITLES.comment,
  'COLUMN approvals.decided_at': RECORD_TITLES.at,
};
const notes = Object.entries(NOTES).map(([what, note]) => `COMMENT ON ${what} IS '${note}';`);
export const noteOf = (what: string): string => NOTES[what] ?? '';
export const FIRST_TABLES = [TABLES, ...notes].join('\n');
