//! Puts what was made of the elements into a scene for the graphics card.
use crate::fonts::Fonts;
use crate::made::{Form, Made, Paint, What};
use crate::pictures::{Shown, size_of};
use crate::text::Text;
use crate::textures::Textures;
use crate::tree::{Element, Id, Tree};
use crate::values::{number, transform};
use glifo::FontEmbolden;
use vello_common::kurbo::{Affine, BezPath, Diagonal2, PathEl, Point, Rect, Shape};
use vello_common::peniko::{Color, Extend, Fill, ImageBrush, ImageQuality, ImageSampler};
use vello_gpu::{Resources, Scene};

/// Letters that are smaller on the screen cannot be read, and take the most time of a drawing that is seen as a whole.
const LEAST: f64 = 2.5;

pub struct Painting<'a> {
    pub tree: &'a Tree,
    pub fonts: &'a Fonts,
    pub scene: &'a mut Scene,
    pub resources: &'a mut Resources,
    /// All that is seen, in the dots of the screen.
    pub sight: Rect,
    pub veil: f32,
    pub textures: &'a mut Textures,
}

fn is_apart(a: Rect, b: Rect) -> bool {
    a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1
}

impl Painting<'_> {
    /// `at`: from the units of the drawing to the dots of the screen.
    pub fn paint(&mut self, at: Affine) {
        self.scene.set_transform(Affine::IDENTITY);
        self.scene.set_paint(if self.tree.is_dark() {
            Color::BLACK
        } else {
            Color::WHITE
        });
        self.scene.fill_rect(&self.sight);
        self.element(self.tree.root, at);
        if self.veil > 0.0 {
            self.scene.set_transform(Affine::IDENTITY);
            self.scene.set_paint(Color::new([0.0, 0.0, 0.0, self.veil]));
            self.scene.fill_rect(&self.sight);
        }
    }
    fn element(&mut self, id: Id, outer: Affine) {
        let Some(element) = self.tree.get(id) else {
            return;
        };
        let Some(made) = &element.made else {
            return;
        };
        let Some(bounds) = made.bounds else {
            return;
        };
        if made.faint <= 0.0 || is_apart(outer.transform_rect_bbox(bounds), self.sight) {
            return;
        }
        let at = outer * made.at;
        self.scene.set_transform(at);
        if let Some(clip) = &made.clip {
            self.scene.set_fill_rule(Fill::NonZero);
            self.scene.push_clip_path(clip);
        }
        let is_layer = made.filter.is_some() || made.faint < 1.0;
        if is_layer {
            let faint = (made.faint < 1.0).then_some(made.faint);
            let filter = made.filter.clone();
            self.scene.push_layer(None, None, faint, None, filter);
        }
        self.own(element, made, at);
        if is_layer {
            self.scene.pop_layer();
        }
        if made.clip.is_some() {
            self.scene.pop_clip();
        }
    }
    fn own(&mut self, element: &Element, made: &Made, at: Affine) {
        match &made.what {
            What::Aside => {}
            What::Group => {
                if let Some(color) = made.background {
                    self.scene.set_transform(Affine::IDENTITY);
                    self.scene.set_paint(color);
                    self.scene.fill_rect(&self.sight);
                }
                for child in &element.children {
                    self.element(*child, at);
                }
            }
            What::Form(form) => self.form(form, at),
            What::Text(text) => self.text(text, at),
            What::Picture(shown) => self.picture(shown, at),
        }
    }
    fn picture(&mut self, shown: &Shown, at: Affine) {
        let Some(picture) = &shown.picture else {
            return;
        };
        let scale = (at * shown.at).determinant().abs().sqrt();
        let (name, dots) = picture.for_scale(scale);
        let (whole, own) = (picture.size(), size_of(dots));
        let larger = Affine::scale_non_uniform(whole.width / own.width, whole.height / own.height);
        let seen = shown.at.transform_rect_bbox(whole.to_rect());
        self.scene.set_paint(ImageBrush {
            image: self.textures.of(name, dots),
            sampler: ImageSampler {
                x_extend: Extend::Pad,
                y_extend: Extend::Pad,
                quality: ImageQuality::Medium,
                alpha: 1.0,
            },
        });
        self.scene.set_paint_transform(shown.at * larger);
        self.scene.fill_rect(&seen.intersect(shown.place));
        self.scene.reset_paint_transform();
    }
    /// Takes the paint. `false` for a pattern, which is no paint of the card.
    fn take(&mut self, paint: &Paint, around: Rect) -> bool {
        match paint {
            Paint::Color(color) => self.scene.set_paint(*color),
            Paint::Gradient(gradient) => {
                self.scene.set_paint((**gradient).clone());
                let size = Affine::scale_non_uniform(around.width(), around.height());
                self.scene
                    .set_paint_transform(Affine::translate(around.origin().to_vec2()) * size);
            }
            Paint::Pattern(_) => return false,
        }
        true
    }
    fn form(&mut self, form: &Form, at: Affine) {
        if let Some(fill) = &form.fill {
            if let Paint::Pattern(name) = fill {
                self.pattern(name, form.around, at);
            } else if self.take(fill, form.around) {
                self.scene.set_fill_rule(form.rule);
                self.scene.fill_path(&form.path);
                self.scene.reset_paint_transform();
            }
        }
        if let Some((paint, pen)) = &form.line
            && self.take(paint, form.around)
        {
            self.scene.set_stroke(pen.clone());
            self.scene.stroke_path(&form.path);
            self.scene.reset_paint_transform();
        }
    }
    fn text(&mut self, text: &Text, at: Affine) {
        if f64::from(text.size) * at.determinant().abs().sqrt() < LEAST {
            return;
        }
        self.scene.set_fill_rule(Fill::NonZero);
        for run in &text.runs {
            let (Some(ink), Some(font)) = (&run.ink, self.fonts.all.get(run.font)) else {
                continue;
            };
            if !self.take(ink, text.bounds) {
                continue;
            }
            let place = font.coords();
            let mut letters = self
                .scene
                .glyph_run(self.resources, &font.data)
                .font_size(run.size)
                .hint(false)
                .normalized_coords(&place);
            if font.embolden {
                let more = f64::from(run.size) / 48.0;
                letters = letters.font_embolden(FontEmbolden::new(Diagonal2::new(more, more)));
            }
            if let Some(skew) = font.skew {
                let by = f64::from(skew).to_radians().tan();
                letters = letters.glyph_transform(Affine::skew(-by, 0.0));
            }
            // A letter that cannot be painted is left out
            let _ = letters.fill_glyphs(run.glyphs.iter().copied());
            self.scene.reset_paint_transform();
        }
        for (line, ink) in &text.lines {
            if let Some(ink) = ink
                && self.take(ink, *line)
            {
                self.scene.fill_rect(line);
                self.scene.reset_paint_transform();
            }
        }
    }
    /// The grid: lines from one side to the other, in place of a small picture a thousand times.
    fn pattern(&mut self, name: &str, area: Rect, at: Affine) {
        let Some(pattern) = self.tree.named(name).and_then(|id| self.tree.get(id)) else {
            return;
        };
        let real = |name: &str| pattern.get(name).and_then(number).unwrap_or(0.0);
        let (wide, high) = (real("width"), real("height"));
        if wide <= 0.0 || high <= 0.0 {
            return;
        }
        let own = pattern.get("patternTransform");
        self.scene
            .set_transform(at * own.map_or(Affine::IDENTITY, transform));
        for child in &pattern.children {
            let made = self.tree.get(*child).and_then(|child| child.made.as_ref());
            let Some(What::Form(form)) = made.map(|made| &made.what) else {
                continue;
            };
            let Some((Paint::Color(ink), pen)) = &form.line else {
                continue;
            };
            self.scene.set_paint(*ink);
            for (point, is_upright) in starts(&form.path) {
                let (own, step, first, from, to) = if is_upright {
                    (point.x, wide, real("x"), area.x0, area.x1)
                } else {
                    (point.y, high, real("y"), area.y0, area.y1)
                };
                let mut tile = first + ((from - first) / step).floor() * step;
                while tile < to {
                    // What reaches out of the pattern is cut off
                    let near = tile + (own - pen.width / 2.0).max(0.0);
                    let far = tile + (own + pen.width / 2.0).min(step);
                    let line = if is_upright {
                        Rect::new(near, area.y0, far, area.y1)
                    } else {
                        Rect::new(area.x0, near, area.x1, far)
                    };
                    self.scene.fill_rect(&line);
                    tile += step;
                }
            }
        }
        self.scene.set_transform(at);
    }
}

/// Where the straight lines of the path begin, and whether they go down.
fn starts(path: &BezPath) -> impl Iterator<Item = (Point, bool)> {
    let mut last = Point::ZERO;
    path.path_elements(0.1).filter_map(move |part| match part {
        PathEl::MoveTo(to) => {
            last = to;
            None
        }
        PathEl::LineTo(to) => Some((last, (to.x - last.x).abs() < 1e-9)),
        _ => None,
    })
}
