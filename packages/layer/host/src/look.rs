//! How a part of a picture is painted. What a part does not say itself, it has from the one it lies in.
use crate::values::{color, number, numbers, reference};
use std::rc::Rc;
use vello_common::kurbo::{Cap, Join, Stroke};
use vello_common::peniko::{Color, Fill};

#[derive(Clone, PartialEq, Debug)]
pub enum Ink {
    None,
    Color(Color),
    /// A gradient or a pattern, by its name.
    Named(Rc<str>),
}
/// Where a pointer hits a part.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Hits {
    /// Where it is painted.
    Painted,
    /// Everywhere in it and on its edge, painted or not.
    All,
    /// On its edge.
    Edge,
    Nowhere,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Anchor {
    Start,
    Middle,
    End,
}

#[derive(Clone, Debug)]
#[expect(
    clippy::struct_excessive_bools,
    reason = "each is a look of its own in CSS"
)]
pub struct Look {
    pub fill: Ink,
    pub stroke: Ink,
    pub fill_faint: f32,
    pub stroke_faint: f32,
    pub rule: Fill,
    pub pen: Stroke,
    pub family: Rc<str>,
    pub size: f32,
    pub bold: bool,
    pub italic: bool,
    pub anchor: Anchor,
    pub spacing: f32,
    pub underline: bool,
    pub strike: bool,
    pub hits: Hits,
}

impl Default for Look {
    fn default() -> Self {
        Self {
            fill: Ink::Color(Color::BLACK),
            stroke: Ink::None,
            fill_faint: 1.0,
            stroke_faint: 1.0,
            rule: Fill::NonZero,
            pen: Stroke::new(1.0).with_caps(Cap::Butt).with_join(Join::Miter),
            family: "sans-serif".into(),
            size: 16.0,
            bold: false,
            italic: false,
            anchor: Anchor::Start,
            spacing: 0.0,
            underline: false,
            strike: false,
            hits: Hits::Painted,
        }
    }
}

fn ink(text: &str, dark: bool) -> Ink {
    match reference(text) {
        Some(name) => Ink::Named(name.into()),
        None => color(text, dark).map_or(Ink::None, Ink::Color),
    }
}

impl Look {
    /// The look of a part that says this of itself and lies in one with this look.
    pub fn within<'a>(&self, said: impl Iterator<Item = (&'a str, &'a str)>, dark: bool) -> Self {
        let mut look = self.clone();
        for (name, value) in said {
            look.apply(name, value, dark);
        }
        look
    }
    fn apply(&mut self, name: &str, value: &str, dark: bool) {
        let real = || number(value).unwrap_or(0.0);
        match name {
            "fill" => self.fill = ink(value, dark),
            "stroke" => self.stroke = ink(value, dark),
            "fill-opacity" => self.fill_faint = real() as f32,
            "stroke-opacity" => self.stroke_faint = real() as f32,
            "stroke-width" => self.pen.width = real(),
            "stroke-dasharray" => self.pen.dash_pattern = numbers(value).into_iter().collect(),
            "stroke-dashoffset" => self.pen.dash_offset = real(),
            "stroke-miterlimit" => self.pen.miter_limit = real(),
            "stroke-linejoin" => {
                self.pen.join = match value {
                    "round" => Join::Round,
                    "bevel" => Join::Bevel,
                    _ => Join::Miter,
                }
            }
            "stroke-linecap" => {
                let cap = match value {
                    "round" => Cap::Round,
                    "square" => Cap::Square,
                    _ => Cap::Butt,
                };
                (self.pen.start_cap, self.pen.end_cap) = (cap, cap);
            }
            "fill-rule" | "clip-rule" => {
                self.rule = if value == "evenodd" {
                    Fill::EvenOdd
                } else {
                    Fill::NonZero
                }
            }
            "font-family" => self.family = value.into(),
            "font-size" => self.size = real() as f32,
            "font-weight" => self.bold = value == "bold" || real() >= 600.0,
            "font-style" => self.italic = value == "italic",
            "letter-spacing" => self.spacing = real() as f32,
            "text-anchor" => {
                self.anchor = match value {
                    "middle" => Anchor::Middle,
                    "end" => Anchor::End,
                    _ => Anchor::Start,
                }
            }
            "text-decoration" => {
                self.underline = value.contains("underline");
                self.strike = value.contains("line-through");
            }
            "pointer-events" => {
                self.hits = match value {
                    "all" => Hits::All,
                    "stroke" => Hits::Edge,
                    "none" => Hits::Nowhere,
                    _ => Hits::Painted,
                }
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_part_has_what_it_does_not_say_from_around_it() {
        let outer = Look::default().within(
            [("stroke", "#ff0000"), ("stroke-width", "3")].into_iter(),
            false,
        );
        let inner = outer.within(
            [("fill", "none"), ("stroke-dasharray", "4 2")].into_iter(),
            false,
        );
        assert_eq!(inner.fill, Ink::None);
        assert_eq!(inner.stroke, Ink::Color(Color::from_rgb8(255, 0, 0)));
        assert_eq!(
            (inner.pen.width, &inner.pen.dash_pattern[..]),
            (3.0, &[4.0, 2.0][..])
        );
    }
}
