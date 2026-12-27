import { readDiagram, type Diagram } from 'meguri/preact';
import { useEffect, useState } from 'preact/hooks';

/** The drawing of a text that was kept. It takes a moment. */
export function useDiagram(text: string): Diagram | undefined {
  const [read, setRead] = useState<{ readonly text: string; readonly diagram: Diagram }>();
  useEffect(() => {
    let isLeft = false;
    const start = async (): Promise<void> => {
      const diagram = await readDiagram(text);
      if (!isLeft) setRead({ text, diagram });
    };
    void start();
    return () => {
      isLeft = true;
    };
  }, [text]);
  return read?.text === text ? read.diagram : undefined;
}
