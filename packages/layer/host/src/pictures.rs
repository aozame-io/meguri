//! The pictures in the drawing. Those in the file are shown; one at an address on the web is not fetched.
use data_encoding::BASE64_MIME_PERMISSIVE;
use resvg::{tiny_skia, usvg};
use std::collections::HashMap;
use std::rc::Rc;
use vello_common::kurbo::{Affine, Rect, Size};
use vello_common::pixmap::Pixmap;

/// A picture, and the same one smaller and smaller: the card skips dots when it makes one much smaller itself.
#[derive(Debug)]
pub struct Picture {
    /// Another one for each picture.
    number: u64,
    sizes: Vec<Pixmap>,
}
impl Picture {
    /// The most sizes that there are.
    const SIZES: u64 = 16;

    fn new(number: u64, whole: Pixmap) -> Self {
        let mut sizes = vec![whole];
        while let Some(small) = sizes.last().and_then(halved) {
            sizes.push(small);
        }
        Self { number, sizes }
    }
    pub fn size(&self) -> Size {
        size_of(&self.sizes[0])
    }
    /// What to paint where a dot of the whole picture is `scale` dots of the screen: its name on the card, and its dots.
    pub fn for_scale(&self, scale: f64) -> (u64, &Pixmap) {
        let smaller = (1.0 / scale).log2().max(0.0) as usize;
        let which = smaller.min(self.sizes.len() - 1);
        (self.number * Self::SIZES + which as u64, &self.sizes[which])
    }
}
pub fn size_of(dots: &Pixmap) -> Size {
    Size::new(dots.width().into(), dots.height().into())
}
/// Each dot is the middle of four. Nothing when there is no smaller one.
fn halved(from: &Pixmap) -> Option<Pixmap> {
    let (wide, high) = (usize::from(from.width()), usize::from(from.height()));
    if wide.min(high) < 2 {
        return None;
    }
    let dots = from.data_as_u8_slice();
    let mut all = Vec::with_capacity(wide * high);
    for y in 0..high / 2 {
        for x in 0..wide / 2 {
            let first = (y * 2 * wide + x * 2) * 4;
            for part in first..first + 4 {
                let below = part + wide * 4;
                let four = [part, part + 4, below, below + 4];
                let sum: u16 = four.iter().map(|at| u16::from(dots[*at])).sum();
                all.push(((sum + 2) / 4) as u8);
            }
        }
    }
    filled((wide / 2) as u16, (high / 2) as u16, &all)
}

/// A picture in its place.
#[derive(Debug)]
pub struct Shown {
    /// Nothing where it cannot be read.
    pub picture: Option<Rc<Picture>>,
    /// What there is room for. What the picture has beside it is cut off.
    pub place: Rect,
    /// From the dots of the picture to its place.
    pub at: Affine,
}

#[derive(Default)]
pub struct Pictures {
    known: HashMap<String, Option<Rc<Picture>>>,
}

/// The longest side that a picture is kept with.
const MOST: f64 = 4096.0;

impl Pictures {
    /// `fits`: as `preserveAspectRatio` says it.
    pub fn shown(&mut self, address: &str, place: Rect, fits: &str) -> Shown {
        if !self.known.contains_key(address) {
            let number = self.known.len() as u64;
            let picture = read(address).map(|dots| Rc::new(Picture::new(number, dots)));
            self.known.insert(address.to_owned(), picture);
        }
        let picture = self.known[address].clone();
        let size = picture
            .as_ref()
            .map_or(Size::new(1.0, 1.0), |picture| picture.size());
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

fn read(address: &str) -> Option<Pixmap> {
    let (kind, rest) = address.strip_prefix("data:")?.split_once(',')?;
    // The files of draw.io leave out `;base64`
    let is_text = kind.starts_with("image/svg") && rest.trim_start().starts_with(['<', '%']);
    let bytes = if is_text {
        unescaped(rest)
    } else {
        BASE64_MIME_PERMISSIVE.decode(rest.as_bytes()).ok()?
    };
    if kind.starts_with("image/svg") {
        vector(&bytes)
    } else {
        dots(&bytes)
    }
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
            let (_, dots) = picture.for_scale(1.0);
            assert_eq!(dots.sample(5, 5).to_u8_array(), [255, 0, 0, 255]);
            shown.at.transform_rect_bbox(picture.size().to_rect())
        };
        assert_eq!(around("xMidYMid meet"), Rect::new(10.0, 0.0, 30.0, 40.0));
        assert_eq!(around("xMidYMid slice"), Rect::new(0.0, -20.0, 40.0, 60.0));
        assert_eq!(around("none"), place);
    }

    #[test]
    fn a_picture_seen_small_is_painted_from_a_smaller_one() {
        let checks: Vec<u8> = (0..64)
            .flat_map(|i| [[0; 4], [255; 4]][(i + i / 8) % 2])
            .collect();
        let picture = Picture::new(3, filled(8, 8, &checks).expect("it is as large as it says"));
        let wide = |scale: f64| picture.for_scale(scale).1.width();
        assert_eq!(
            [4.0, 1.0, 0.6, 0.5, 0.2, 0.01].map(wide),
            [8, 8, 8, 4, 2, 1]
        );
        let (name, dots) = picture.for_scale(0.5);
        assert_eq!(dots.sample(1, 1).to_u8_array(), [128; 4]);
        assert_ne!(name, picture.for_scale(1.0).0);
    }

    #[test]
    fn an_address_on_the_web_is_not_fetched() {
        let shown = Pictures::default().shown("https://example.com/a.png", Rect::ZERO, "");
        assert!(shown.picture.is_none());
    }
}
