//! A line of text as letters in their places. The drawing has broken it into lines already.
use crate::fonts::{Face, Fonts};
use crate::look::{Anchor, Look};
use crate::made::{Paint, paint};
use crate::tree::{Element, Id, Tree};
use crate::values::number;
use glifo::Glyph;
use std::rc::Rc;
use vello_common::kurbo::Rect;

/// Letters beside each other of one font, size and color.
#[derive(Debug)]
pub struct Run {
    pub font: usize,
    pub size: f32,
    pub ink: Option<Paint>,
    pub glyphs: Vec<Glyph>,
}
#[derive(Debug, Default)]
pub struct Text {
    pub runs: Vec<Run>,
    /// The lines under the letters, and through them.
    pub lines: Vec<(Rect, Option<Paint>)>,
    pub bounds: Rect,
    /// The largest letters.
    pub size: f32,
}

/// A piece of the text that looks the same all over.
struct Piece<'a> {
    text: &'a str,
    look: Look,
}
fn pieces<'a>(tree: &'a Tree, inside: &[Id], look: &Look, all: &mut Vec<Piece<'a>>) {
    for child in inside.iter().filter_map(|id| tree.get(*id)) {
        if child.tag.is_empty() {
            all.push(Piece {
                text: &child.text,
                look: look.clone(),
            });
        } else {
            let own = look.within(tree.sheet.all(tree, child), tree.is_dark());
            pieces(tree, &child.children, &own, all);
        }
    }
}

pub fn lay(tree: &Tree, element: &Element, look: &Look, fonts: &mut Fonts) -> Text {
    let mut all = vec![];
    pieces(tree, &element.children, look, &mut all);
    let at = |name: &str| element.get(name).and_then(number).unwrap_or(0.0) as f32;
    let (left, base) = (at("x"), at("y"));
    let mut text = Text::default();
    let mut x = 0.0_f32;
    for Piece { text: said, look } in &all {
        let face = Rc::new(Face::new(&look.family, look.bold, look.italic));
        let ink = paint(tree, &look.fill, look.fill_faint);
        let from = x;
        for sign in said.chars() {
            let letter = fonts.letter(&face, sign);
            let glyph = Glyph {
                id: letter.glyph,
                x,
                y: base,
            };
            x += letter.width * look.size + look.spacing;
            match text.runs.last_mut() {
                // The first letter of a piece begins a run
                Some(run) if run.font == letter.font && glyph.x > from => run.glyphs.push(glyph),
                _ => text.runs.push(Run {
                    font: letter.font,
                    size: look.size,
                    ink: ink.clone(),
                    glyphs: vec![glyph],
                }),
            }
        }
        let size = f64::from(look.size);
        let mut line = |down: f64| {
            let top = f64::from(base) + down * size;
            let place = Rect::new(from.into(), top, x.into(), top + size / 14.0);
            text.lines.push((place, ink.clone()));
        };
        if look.underline {
            line(0.1);
        }
        if look.strike {
            line(-0.3);
        }
        text.size = text.size.max(look.size);
    }
    let start = match look.anchor {
        Anchor::Start => left,
        Anchor::Middle => left - x / 2.0,
        Anchor::End => left - x,
    };
    for glyph in text.runs.iter_mut().flat_map(|run| &mut run.glyphs) {
        glyph.x += start;
    }
    for (line, _) in &mut text.lines {
        (line.x0, line.x1) = (line.x0 + f64::from(start), line.x1 + f64::from(start));
    }
    let (base, size) = (f64::from(base), f64::from(text.size));
    let (start, end) = (f64::from(start), f64::from(start + x));
    text.bounds = Rect::new(start, base - size, end, base + size * 0.3);
    text
}
