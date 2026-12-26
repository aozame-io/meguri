/* tslint:disable */
/* eslint-disable */

export class Painter {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Nothing where the browser has no WebGL2 for it.
     */
    static begin(canvas: HTMLCanvasElement): Painter | undefined;
    /**
     * The boxes (left, top, right, bottom) of the things with these numbers.
     */
    boxes(numbers: Uint32Array | number[]): Float64Array;
    /**
     * Things that are new, or look another way. `false` when one of them cannot be read.
     */
    bring(numbers: Float64Array | number[], texts: string): boolean;
    drop_things(numbers: Uint32Array | number[]): void;
    /**
     * The stamps are not where they were: each has to be drawn again.
     */
    forget_stamps(): void;
    /**
     * Puts what is seen together, for a screen of `size` dots and a view with `at`: the scale, and where the zero of the drawing is, in
     * dots. `area` is the part of the screen that is painted: left, top, width and height. `now` is the time for what moves, and left out
     * where nothing does. Says whether something moves, or, for a part, whether that cannot be painted alone; nothing when there is no
     * room for all stamps.
     */
    lay(stamps: any, size: Uint16Array | number[], at: Float64Array | number[], area: Uint16Array | number[], is_quick: boolean, now?: number | null): boolean | undefined;
    order(numbers: Uint32Array | number[]): void;
    /**
     * The texture that the stamps with this page are on.
     */
    page(page: number, texture: WebGLTexture, width: number, height: number): void;
    /**
     * Paints what was laid, with its left upper corner there, and nothing around it. The stamps are on their textures now. `false` when
     * it cannot be done.
     */
    paint(left: number, top: number): boolean;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_painter_free: (a: number, b: number) => void;
    readonly painter_begin: (a: any) => number;
    readonly painter_boxes: (a: number, b: number, c: number, d: number) => void;
    readonly painter_bring: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly painter_drop_things: (a: number, b: number, c: number) => void;
    readonly painter_forget_stamps: (a: number) => void;
    readonly painter_lay: (a: number, b: any, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => number;
    readonly painter_order: (a: number, b: number, c: number) => void;
    readonly painter_page: (a: number, b: number, c: any, d: number, e: number) => void;
    readonly painter_paint: (a: number, b: number, c: number) => number;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_export5: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
