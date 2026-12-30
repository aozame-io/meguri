/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */

import { filesOf, type FieldEvent } from './events';

type FilePickProps = {
  /** A button or an item of a menu presses it: `inputRef.current?.click()`. */
  inputRef: { current: HTMLInputElement | null };
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
};
/** Opens the window of the browser to choose files. Nothing of it is seen. */
export function FilePick({ inputRef, accept, multiple = false, onFiles }: FilePickProps) {
  return (
    // oxlint-disable-next-line react/forbid-elements -- never seen: what is pressed is a button of Najimu, and its `FileField` is a field
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      multiple={multiple}
      hidden
      onChange={(event: FieldEvent) => onFiles(filesOf(event))}
    />
  );
}
