//! The picture of a window, from the icons that the manifest names.

use std::io::Cursor;

use png::Transformations;
use serde::Deserialize;
use tao::window::Icon;

use crate::page::Page;

#[derive(Deserialize)]
pub struct Picture {
    src: String,
    #[serde(default)]
    purpose: Option<String>,
}

/// The last one is the largest. One that is cut to a form by the system has too much room around it here.
pub fn from_page(page: &Page, icons: &[Picture]) -> Option<Icon> {
    let whole = |one: &&Picture| {
        one.purpose
            .as_deref()
            .is_none_or(|purpose| purpose.contains("any"))
    };
    let picture = icons.iter().rfind(whole)?;
    let (bytes, _) = page.read(picture.src.trim_start_matches("./")).ok()?;
    decoded(&bytes)
}

/// A PNG file as the picture of a window; none for one that cannot be read. A Mac takes it from the app instead.
fn decoded(file: &[u8]) -> Option<Icon> {
    let mut decoder = png::Decoder::new(Cursor::new(file));
    decoder.set_transformations(Transformations::ALPHA | Transformations::normalize_to_color8());
    let mut reader = decoder.read_info().ok()?;
    let mut pixels = vec![0; reader.output_buffer_size()?];
    let info = reader.next_frame(&mut pixels).ok()?;
    pixels.truncate(info.buffer_size());
    let rgba = match info.color_type {
        png::ColorType::Rgba => pixels,
        png::ColorType::GrayscaleAlpha => pixels
            .chunks(2)
            .flat_map(|one| [one[0], one[0], one[0], one[1]])
            .collect(),
        _ => return None,
    };
    Icon::from_rgba(rgba, info.width, info.height).ok()
}
