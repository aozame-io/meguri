//! Reads what the page wrote of a thing. The same order is in `packages/core/src/painter/flat.ts`.
use crate::parts::{Flow, Form, Group, Line, Paint, Part, Stamp, What, blur, shadow};
use std::cell::Cell;
use vello_common::color::{DynamicColor, parse_color};
use vello_common::filter_effects::Filter;
use vello_common::kurbo::{Affine, BezPath, Cap, Join, Rect, Shape, Stroke};
use vello_common::peniko::{Color, Fill, Gradient, InterpolationAlphaSpace, Mix};

/// What the page wrote is something else than what is read here.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Unread;
type Read<T> = Result<T, Unread>;

/// The numbers and the texts, which are taken one after the other. The texts stand on a line each.
pub struct Reader<'a> {
    numbers: std::slice::Iter<'a, f64>,
    texts: std::str::Split<'a, char>,
}

impl<'a> Reader<'a> {
    #[must_use]
    pub fn new(numbers: &'a [f64], texts: &'a str) -> Self {
        Self {
            numbers: numbers.iter(),
            texts: texts.split('\n'),
        }
    }
    fn real(&mut self) -> Read<f64> {
        self.numbers.next().copied().ok_or(Unread)
    }
    #[expect(
        clippy::cast_possible_truncation,
        reason = "opacities and offsets, for which a small number is exact enough"
    )]
    fn part(&mut self) -> Read<f32> {
        Ok(self.real()? as f32)
    }
    #[expect(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "the page counts from 0 and does not come far"
    )]
    fn count(&mut self) -> Read<u32> {
        Ok(self.real()? as u32)
    }
    fn reals<const N: usize>(&mut self) -> Read<[f64; N]> {
        let mut all = [0.0; N];
        for one in &mut all {
            *one = self.real()?;
        }
        Ok(all)
    }
    fn text(&mut self) -> Read<&'a str> {
        self.texts.next().ok_or(Unread)
    }
    fn color(&mut self) -> Read<Color> {
        let color = parse_color(self.text()?.trim()).map(DynamicColor::to_alpha_color);
        Ok(color.map_err(|_| Unread)?.multiply_alpha(self.part()?))
    }
    fn path(&mut self) -> Read<BezPath> {
        BezPath::from_svg(self.text()?).map_err(|_| Unread)
    }
    fn rule(&mut self) -> Read<Fill> {
        Ok(if self.count()? == 1 {
            Fill::EvenOdd
        } else {
            Fill::NonZero
        })
    }
    /// Nothing where it is not painted.
    fn paint(&mut self) -> Read<Option<Paint>> {
        let gradient = match self.count()? {
            0 => return Ok(None),
            1 => return Ok(Some(Paint::Color(self.color()?))),
            2 => {
                let [x1, y1, x2, y2] = self.reals()?;
                Gradient::new_linear((x1, y1), (x2, y2))
            }
            3 => Gradient::new_radial((0.5, 0.5), 0.5),
            _ => return Err(Unread),
        };
        let stops = (0..self.count()?).map(|_| Ok((self.part()?, self.color()?)));
        let stops: Vec<(f32, Color)> = stops.collect::<Read<_>>()?;
        // As SVG does: a color that cannot be seen yet still counts on the way to the next
        let gradient = gradient
            .with_stops(&stops[..])
            .with_interpolation_alpha_space(InterpolationAlphaSpace::Unpremultiplied);
        Ok(Some(Paint::Gradient(Box::new(gradient))))
    }
    /// How a line is drawn that is painted with that along the path.
    fn line(&mut self, paint: Paint, path: &BezPath) -> Read<Line> {
        let [width, miter_limit] = self.reals()?;
        let cap = match self.count()? {
            1 => Cap::Round,
            2 => Cap::Square,
            _ => Cap::Butt,
        };
        let join = match self.count()? {
            1 => Join::Round,
            2 => Join::Bevel,
            _ => Join::Miter,
        };
        // The lengths of dashes may be parts of the whole path, whatever its length is
        let whole = self.real()?;
        let by = if whole > 0.0 {
            path.perimeter(0.1) / whole
        } else {
            1.0
        };
        let from = self.real()? * by;
        let dashes = (0..self.count()?).map(|_| Ok(self.real()? * by));
        let dashes: Vec<f64> = dashes.collect::<Read<_>>()?;
        let flow = if self.count()? == 1 {
            let [period, time, wait, back] = self.reals()?;
            Some(Flow {
                period: period * by,
                time,
                wait,
                is_back: back > 0.0,
            })
        } else {
            None
        };
        let mut pen = Stroke::new(width)
            .with_caps(cap)
            .with_join(join)
            .with_miter_limit(miter_limit);
        // A line that is drawn all of nothing is a whole one
        if dashes.iter().sum::<f64>() > 0.0 {
            pen = pen.with_dashes(from, dashes);
        }
        Ok(Line { paint, pen, flow })
    }
    fn filter(&mut self) -> Read<Option<Filter>> {
        match self.count()? {
            0 => Ok(None),
            1 => Ok(Some(blur(self.part()?))),
            2 => {
                let how = [self.part()?, self.part()?, self.part()?];
                Ok(Some(shadow(how, self.color()?)))
            }
            _ => Err(Unread),
        }
    }
    /// In the order of `MIXES` in `packages/core/src/effects.ts`.
    fn mix(&mut self) -> Read<Mix> {
        const ALL: [Mix; 16] = [
            Mix::Normal,
            Mix::Multiply,
            Mix::Screen,
            Mix::Overlay,
            Mix::Darken,
            Mix::Lighten,
            Mix::ColorDodge,
            Mix::ColorBurn,
            Mix::HardLight,
            Mix::SoftLight,
            Mix::Difference,
            Mix::Exclusion,
            Mix::Hue,
            Mix::Saturation,
            Mix::Color,
            Mix::Luminosity,
        ];
        let number = self.count()?;
        ALL.get(number as usize).copied().ok_or(Unread)
    }
    fn group(&mut self) -> Read<Group> {
        let at = Affine::new(self.reals()?);
        let faint = self.part()?;
        let mix = self.mix()?;
        let clip = if self.count()? == 1 {
            Some((self.path()?, self.rule()?))
        } else {
            None
        };
        let filter = self.filter()?;
        Ok(Group {
            parts: self.parts()?,
            at,
            faint,
            mix,
            clip,
            filter,
        })
    }
    fn form(&mut self) -> Read<Form> {
        let path = self.path()?;
        let rule = self.rule()?;
        let fill = self.paint()?;
        let line = match self.paint()? {
            Some(paint) => Some(self.line(paint, &path)?),
            None => None,
        };
        Ok(Form::new(path, rule, fill, line))
    }
    fn stamp(&mut self) -> Read<Part> {
        let number = self.count()?;
        let size = Some(self.real()?).filter(|size| *size > 0.0);
        let [x, y, width, height] = self.reals()?;
        Ok(Part {
            what: What::Stamp(Stamp {
                number,
                size,
                spot: Cell::new(None),
            }),
            bounds: Rect::new(x, y, x + width, y + height),
        })
    }
    /// All up to the end of the group that they are in.
    fn parts(&mut self) -> Read<Vec<Part>> {
        let mut all = vec![];
        loop {
            all.push(match self.count()? {
                0 => return Ok(all),
                1 => self.group()?.into(),
                2 => self.form()?.into(),
                3 => self.stamp()?,
                _ => return Err(Unread),
            });
        }
    }
    /// The next thing with its number; nothing where there is no other.
    ///
    /// # Errors
    /// The page wrote something that is not known here.
    pub fn thing(&mut self) -> Read<Option<(u32, Part)>> {
        if self.numbers.len() == 0 {
            return Ok(None);
        }
        let number = self.count()?;
        let group = Group {
            parts: self.parts()?,
            ..Group::default()
        };
        Ok(Some((number, group.into())))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RED: Color = Color::from_rgb8(255, 0, 0);

    #[test]
    fn a_thing_is_read_with_all_that_lies_in_it() {
        let numbers = [
            7.0, // the number of the thing
            1.0, 1.0, 0.0, 0.0, 1.0, 10.0, 20.0, 0.5, 1.0, 0.0,
            0.0, // a group, moved, faint and mixed
            2.0, 0.0, 1.0, 1.0, 1.0, 0.5, 2.0, 4.0, 1.0, 1.0, 0.0, 0.0, 2.0, 6.0, 3.0,
            0.0, // a form
            3.0, 4.0, 12.0, 0.0, 0.0, 50.0, 12.0, // letters
            0.0, 0.0,
        ];
        let texts = "M0 0L30 0L30 10Z\n#ff0000\nrgb(255, 0, 0)";
        let mut reader = Reader::new(&numbers, texts);
        let (number, part) = reader.thing().ok().flatten().expect("it can be read");
        assert_eq!(number, 7);
        assert_eq!(part.bounds, Rect::new(8.5, 18.5, 60.0, 32.0));
        assert!(matches!(reader.thing(), Ok(None)));
        let What::Group(thing) = part.what else {
            panic!("a thing is a group")
        };
        let What::Group(group) = &thing.parts[0].what else {
            panic!("it has a group in it")
        };
        assert_eq!(group.mix, Mix::Multiply);
        let [form, letters] = &group.parts[..] else {
            panic!("there are two parts in it")
        };
        let What::Form(form) = &form.what else {
            panic!("the first is a form")
        };
        assert!(matches!(form.fill, Some(Paint::Color(color)) if color == RED));
        let Line { paint, pen, .. } = form.line.as_ref().expect("it has a line");
        assert!(matches!(paint, Paint::Color(color) if *color == RED.multiply_alpha(0.5)));
        assert_eq!((pen.width, &pen.dash_pattern[..]), (2.0, &[6.0, 3.0][..]));
        assert!(matches!(&letters.what, What::Stamp(stamp) if stamp.number == 4));
    }

    #[test]
    fn dashes_flow_along_a_line_of_any_length() {
        // A line of 200, which counts as 100, with a dot on each quarter that goes one quarter in 400 ms
        let numbers = [
            1.0, 2.0, 0.0, 0.0, 1.0, 1.0, 4.0, 4.0, 1.0, 1.0, 100.0, 0.0, 2.0, 0.0, 25.0, 1.0,
            25.0, 400.0, 0.0, 0.0, 0.0,
        ];
        let mut reader = Reader::new(&numbers, "M0 0L200 0\nred");
        let (_, part) = reader.thing().ok().flatten().expect("it can be read");
        let What::Group(thing) = part.what else {
            panic!("a thing is a group")
        };
        let What::Form(form) = &thing.parts[0].what else {
            panic!("it has a form in it")
        };
        let Line { pen, flow, .. } = form.line.as_ref().expect("it has a line");
        assert_eq!(pen.dash_pattern[..], [0.0, 50.0]);
        let flow = flow.expect("it moves");
        assert_eq!(
            [0.0, 100.0, 500.0].map(|now| flow.offset(now)),
            [50.0, 37.5, 37.5]
        );
    }

    #[test]
    fn what_nobody_knows_is_not_read() {
        assert!(Reader::new(&[1.0, 9.0, 0.0], "").thing().is_err());
        let odd = [1.0, 2.0, 0.0, 1.0, 1.0, 0.0, 0.0];
        let texts = "M0 0L1 1\nno color at all";
        assert!(Reader::new(&odd, texts).thing().is_err());
    }
}
