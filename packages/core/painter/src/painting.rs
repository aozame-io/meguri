//! Puts the parts of the things into a scene for the graphics card.
use crate::parts::{Form, Group, Line, Paint, Part, Spot, Stamp, What};
use vello_common::TextureId;
use vello_common::geometry::RectU16;
use vello_common::kurbo::{Affine, Rect};
use vello_common::paint::{ImageSource, TextureRegion};
use vello_common::peniko::{Extend, Fill, ImageBrush, ImageQuality, ImageSampler, Mix};
use vello_gpu::Scene;

/// Letters that are smaller on the screen are only dust, and take the most time of a drawing that is seen as a whole.
const LEAST: f64 = 2.0;
/// A blur that spreads no farther on the screen is not seen.
const SHARP: f64 = 0.35;

/// A stamp that is larger on the screen, in dots, is drawn only where it is seen, and so far around that.
const LARGE: f64 = 1024.0;
const AROUND: f64 = 256.0;

/// Has a stamp drawn by the browser, or the part of it that is asked for. Nothing when there is no more room on the textures.
pub trait Drawer {
    fn drawn(&mut self, number: u32, scale: f64, part: Rect) -> Option<Spot>;
}

pub struct Painting<'a, D> {
    pub scene: &'a mut Scene,
    pub drawer: &'a mut D,
    /// All that is seen, in the dots of the scene.
    pub sight: Rect,
    /// The part of it that is painted.
    pub area: Rect,
    /// While the view is zoomed, stamps of about the right size do.
    pub is_quick: bool,
    /// The round of the textures.
    pub round: u32,
    /// The time, in milliseconds. Nothing where nothing moves.
    pub now: Option<f64>,
    /// Something is painted that moves.
    pub is_moving: bool,
    /// Something is painted whose look goes by what is around it.
    pub is_blurred: bool,
}
/// There was no room for a stamp.
pub struct Full;

fn is_apart(a: Rect, b: Rect) -> bool {
    a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1
}
fn scale_of(at: Affine) -> f64 {
    at.determinant().abs().sqrt()
}

impl<D: Drawer> Painting<'_, D> {
    /// `at`: from the units of the drawing to the dots of the screen.
    pub fn part(&mut self, part: &Part, at: Affine) -> Result<(), Full> {
        if is_apart(at.transform_rect_bbox(part.bounds), self.area) {
            return Ok(());
        }
        match &part.what {
            What::Group(group) => return self.group(group, at),
            What::Form(form) => self.form(form, at),
            What::Stamp(stamp) => return self.stamp(stamp, part.bounds, at),
        }
        Ok(())
    }
    fn group(&mut self, group: &Group, outer: Affine) -> Result<(), Full> {
        if group.faint <= 0.0 {
            return Ok(());
        }
        let at = outer * group.at;
        self.scene.set_transform(at);
        if let Some((clip, rule)) = &group.clip {
            self.scene.set_fill_rule(*rule);
            if group.has_filter() {
                // A path would cut what is blurred before that is done, and its edges would fade
                self.scene.push_layer(Some(clip), None, None, None, None);
            } else {
                self.scene.push_clip_path(clip);
            }
        }
        let filter = group.filter.as_ref();
        let filter = filter.filter(|filter| crate::parts::spread(filter) * scale_of(at) > SHARP);
        self.is_blurred |= filter.is_some();
        let is_mixed = group.mix != Mix::Normal;
        let is_layer = filter.is_some() || group.faint < 1.0 || is_mixed;
        if is_layer {
            let faint = (group.faint < 1.0).then_some(group.faint);
            self.scene.push_layer(
                None,
                is_mixed.then(|| group.mix.into()),
                faint,
                None,
                filter.cloned(),
            );
        }
        let done = group.parts.iter().try_for_each(|part| self.part(part, at));
        if is_layer {
            self.scene.pop_layer();
        }
        if group.clip.is_some() {
            if group.has_filter() {
                self.scene.pop_layer();
            } else {
                self.scene.pop_clip();
            }
        }
        done
    }
    fn take(&mut self, paint: &Paint, around: Rect) {
        match paint {
            Paint::Color(color) => self.scene.set_paint(*color),
            Paint::Gradient(gradient) => {
                self.scene.set_paint((**gradient).clone());
                let size = Affine::scale_non_uniform(around.width(), around.height());
                self.scene
                    .set_paint_transform(Affine::translate(around.origin().to_vec2()) * size);
            }
        }
    }
    fn form(&mut self, form: &Form, at: Affine) {
        self.scene.set_transform(at);
        if let Some(fill) = &form.fill {
            self.take(fill, form.around);
            self.scene.set_fill_rule(form.rule);
            self.scene.fill_path(&form.path);
            self.scene.reset_paint_transform();
        }
        if let Some(Line { paint, pen, flow }) = &form.line {
            self.take(paint, form.around);
            let mut pen = pen.clone();
            if let (Some(flow), Some(now)) = (flow, self.now) {
                pen.dash_offset = flow.offset(now);
                self.is_moving = true;
            }
            self.scene.set_stroke(pen);
            self.scene.stroke_path(&form.path);
            self.scene.reset_paint_transform();
        }
    }
    fn stamp(&mut self, stamp: &Stamp, bounds: Rect, at: Affine) -> Result<(), Full> {
        let scale = scale_of(at);
        if stamp.size.is_some_and(|size| size * scale < LEAST) {
            return Ok(());
        }
        let is_large = bounds.width().max(bounds.height()) * scale > LARGE;
        let seen = if is_large {
            bounds.intersect(at.inverse().transform_rect_bbox(self.sight))
        } else {
            bounds
        };
        let known = stamp.spot.get().filter(|spot| {
            let by = scale / spot.scale;
            let is_right = (by - 1.0).abs() < 1e-3 || (self.is_quick && by > 0.5 && by < 2.0);
            spot.round == self.round && is_right && spot.part.contains_rect(seen)
        });
        let spot = if let Some(spot) = known {
            spot
        } else {
            let part = if is_large {
                let around = AROUND / scale;
                bounds.intersect(seen.inflate(around, around))
            } else {
                bounds
            };
            let drawn = self.drawer.drawn(stamp.number, scale, part);
            drawn.ok_or(Full)?
        };
        stamp.spot.set(Some(spot));
        let Some([left, top, right, bottom]) = spot.on else {
            return Ok(());
        };
        // From the dots of the stamp to those of the screen
        let mut place = at * Affine::translate(spot.corner) * Affine::scale(1.0 / spot.dots);
        let [along, b, c, down, x, y] = place.as_coeffs();
        let is_even = (along - 1.0).abs() < 1e-2 && (down - 1.0).abs() < 1e-2;
        if is_even && b.abs() < 1e-6 && c.abs() < 1e-6 {
            // Dot on dot, as sharp as the browser drew it
            place = Affine::translate((x.round(), y.round()));
        }
        self.scene.set_transform(place);
        self.scene.set_fill_rule(Fill::NonZero);
        self.scene.set_paint(ImageBrush {
            image: ImageSource::external_texture(
                TextureId(spot.page.into()),
                TextureRegion::Rect(RectU16::new(left, top, right, bottom)),
                true,
            ),
            sampler: ImageSampler {
                x_extend: Extend::Pad,
                y_extend: Extend::Pad,
                quality: ImageQuality::Medium,
                alpha: 1.0,
            },
        });
        self.scene.fill_rect(&Rect::new(
            0.0,
            0.0,
            (right - left).into(),
            (bottom - top).into(),
        ));
        Ok(())
    }
}
