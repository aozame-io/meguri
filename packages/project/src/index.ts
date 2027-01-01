/**
 * The documents of a project that is made in steps, one after the other, as plain files: requirements, designs, tests, tasks,
 * reviews and issues have numbers and say what they come from. This reads the files and finds what is missing.
 */
export { dayAfter, dayLike, daysFrom, today } from './days';
export { decoded } from './decoding';
export { findingsOf, waitingFor, type FindingKind, type ProjectFinding } from './findings';
export {
  isSettled,
  itemsIn,
  resultOf,
  taskOf,
  TESTS,
  type Item,
  type Kind,
  type ProjectFile,
  type Task,
} from './items';
export {
  isRead,
  PROJECT_FILE,
  readProject,
  type Counts,
  type Project,
  type Trace,
} from './project';
export { linkedWords, saysSources, withSource } from './linking';
export {
  DIRECT,
  isGap,
  isOpen,
  matrixOf,
  matrixText,
  resultsOf,
  STEPS,
  treeOf,
  type Tree,
} from './matrix';
export { scheduleOf } from './schedule';
export { newProject } from './newProject';
export { projectWords, sayFinding, type ProjectWords } from './words';
