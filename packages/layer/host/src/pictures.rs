//! The pictures in the drawing. Those in the file are shown; one at an address on the web is not fetched.
use data_encoding::BASE64_MIME_PERMISSIVE;
use resvg::{tiny_skia, usvg};
use std::collections::HashMap;
use std::sync::Arc;
use vello_common::kurbo::{Affine, Rect, Size};
use vello_common::pixmap::Pixmap;

/// A picture in its place.
#[derive(Debug)]
pub struct Shown {
    /// Nothing where it cannot be read.
    pub picture: Option<Arc<Pixmap>>,
    /// What there is room for. What the picture has beside it is cut off.
    pub place: Rect,
    /// From the dots of the picture to its place.
    pub at: Affine,
}

#[derive(Default)]
pub struct Pictures {
    known: HashMap<String, Option<Arc<Pixmap>>>,
}

/// The longest side that a picture is kept with.
const MOST: f64 = 4096.0;

impl Pictures {
    /// `fits`: as `preserveAspectRatio` says it.
    pub fn shown(&mut self, address: &str, place: Rect, fits: &str) -> Shown {
        if !self.known.contains_key(address) {
            self.known.insert(address.to_owned(), read(address));
        }
        let picture = self.known[address].clone();
        let size = picture.as_ref().map_or(Size::new(1.0, 1.0), |picture| {
            Size::new(picture.width().into(), picture.height().into())
        });
        let (across, down) = (place.width() / size.width, place.height() / size.height);
        let (across, down) = match fits {
            "none" => (across, down),
            _ if fits.ends_with("slice") => (across.max(down), across.max(down)),
            _ => (across.min(down), across.min(down)),
        };
        let left = place.center().x - size.width * across / 2.0;
        let top = place.center().y - size.height * down / 2.0;
        Shown {
            picture,
            place,
            at: Affine::translate((left, top)) * Affine::scale_non_uniform(across, down),
        }
    }
}

fn read(address: &str) -> Option<Arc<Pixmap>> {
    let (kind, rest) = address.strip_prefix("data:")?.split_once(',')?;
    // The files of draw.io leave out `;base64`
    let is_text = kind.starts_with("image/svg") && rest.trim_start().starts_with(['<', '%']);
    let bytes = if is_text {
        unescaped(rest)
    } else {
        BASE64_MIME_PERMISSIVE.decode(rest.as_bytes()).ok()?
    };
    let picture = if kind.starts_with("image/svg") {
        vector(&bytes)
    } else {
        dots(&bytes)
    };
    picture.map(Arc::new)
}
/// `%3Csvg` is `<svg`.
fn unescaped(text: &str) -> Vec<u8> {
    let mut all = vec![];
    let mut rest = text.as_bytes();
    while let [first, after @ ..] = rest {
        let sign = after.get(..2).filter(|_| *first == b'%').and_then(|two| {
            let two = std::str::from_utf8(two).ok()?;
            u8::from_str_radix(two, 16).ok()
        });
        all.push(sign.unwrap_or(*first));
        rest = if sign.is_some() { &after[2..] } else { after };
    }
    all
}
fn dots(bytes: &[u8]) -> Option<Pixmap> {
    let picture = image::load_from_memory(bytes).ok()?;
    let most = MOST as u32;
    let picture = if picture.width().max(picture.height()) > most {
        picture.thumbnail(most, most)
    } else {
        picture
    };
    let mut picture = picture.into_rgba8();
    for dot in picture.pixels_mut() {
        let [red, green, blue, seen] = dot.0;
        let shaded = |part: u8| (u16::from(part) * u16::from(seen) / 255) as u8;
        dot.0 = [shaded(red), shaded(green), shaded(blue), seen];
    }
    let (wide, high) = (picture.width() as u16, picture.height() as u16);
    filled(wide, high, picture.as_raw())
}
fn vector(bytes: &[u8]) -> Option<Pixmap> {
    let tree = usvg::Tree::from_data(
        bytes,
        &usvg::Options::default(),
        &usvg::Resolvers::default(),
    )
    .ok()?;
    let (wide, high) = (
        f64::from(tree.size().width()),
        f64::from(tree.size().height()),
    );
    // Large enough to be looked at from near
    let scale = (1024.0 / wide.max(high))
        .max(2.0)
        .min(MOST / wide.max(high));
    let (dots_wide, dots_high) = ((wide * scale).ceil(), (high * scale).ceil());
    let mut made = tiny_skia::Pixmap::new(dots_wide as u32, dots_high as u32)?;
    let at = tiny_skia::Transform::from_scale((dots_wide / wide) as f32, (dots_high / high) as f32);
    resvg::render(&tree, at, &mut made.as_mut());
    filled(dots_wide as u16, dots_high as u16, made.data())
}
/// `colors`: red, green, blue and how much is seen for each dot, the first three shaded by the last.
fn filled(wide: u16, high: u16, colors: &[u8]) -> Option<Pixmap> {
    let mut pixmap = Pixmap::new(wide, high);
    let into = pixmap.data_as_u8_slice_mut();
    if into.len() != colors.len() || colors.is_empty() {
        return None;
    }
    into.copy_from_slice(colors);
    pixmap.recompute_may_have_transparency();
    Some(pixmap)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SQUARE: &str = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='20'%3E%3Crect width='10' height='20' fill='red'/%3E%3C/svg%3E";

    #[test]
    fn a_picture_fits_into_its_place_or_covers_it() {
        let mut pictures = Pictures::default();
        let place = Rect::new(0.0, 0.0, 40.0, 40.0);
        let mut around = |fits: &str| {
            let shown = pictures.shown(SQUARE, place, fits);
            let picture = shown.picture.expect("it can be read");
            assert_eq!(picture.sample(5, 5).to_u8_array(), [255, 0, 0, 255]);
            let whole = Rect::new(0.0, 0.0, picture.width().into(), picture.height().into());
            shown.at.transform_rect_bbox(whole)
        };
        assert_eq!(around("xMidYMid meet"), Rect::new(10.0, 0.0, 30.0, 40.0));
        assert_eq!(around("xMidYMid slice"), Rect::new(0.0, -20.0, 40.0, 60.0));
        assert_eq!(around("none"), place);
    }

    #[test]
    fn an_address_on_the_web_is_not_fetched() {
        let shown = Pictures::default().shown("https://example.com/a.png", Rect::ZERO, "");
        assert!(shown.picture.is_none());
    }
}
