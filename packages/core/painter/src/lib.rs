//! Paints the things of a large drawing with the graphics card. The page hands over what each thing looks like as numbers and
//! texts (`packages/core/src/painter/flat.ts` writes them, `reading` reads them), and says which are seen, and from where.
//! Letters and pictures are drawn by the browser, which has the fonts, onto textures (`stamps.ts`).
pub mod parts;
pub mod reading;

#[cfg(target_arch = "wasm32")]
mod painter;
#[cfg(target_arch = "wasm32")]
mod painting;
