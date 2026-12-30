import { pickFiles } from '#najimu-ui';

type Asked = Omit<Parameters<typeof pickFiles>[0], 'onRefuse'>;
/** Opens the window of the browser to choose files. What does not fit to `accept` is handed on too: who reads it says what is wrong with it. */
export const askFiles = (asked: Asked): void => pickFiles({ ...asked, onRefuse: asked.onFiles });
