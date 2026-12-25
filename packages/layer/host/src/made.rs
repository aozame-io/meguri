//! What is painted for an element, ready to be painted again for each frame.
use crate::fonts::Fonts;
use crate::look::{Hits, Ink, Look};
use crate::pictures::{Pictures, Shown};
use crate::text::{Text, lay};
use crate::tree::{Element, Id, Tree};
use crate::values::{color, number, transform};
use std::rc::Rc;
use vello_common::filter_effects::{EdgeMode, Filter, FilterPrimitive};
use vello_common::kurbo::{Affine, BezPath, Circle, Rect, Shape, Stroke};
use vello_common::peniko::{Color, Fill, Gradient};

/// What a line or an area is painted with.
#[derive(Clone, Debug)]
pub enum Paint {
    Color(Color),
    /// Along the box of the path that it is on: its corner is 0, 0 and the one across is 1, 1.
    Gradient(Rc<Gradient>),
    /// The pattern of the grid.
    Pattern(Rc<str>),
}
#[derive(Debug)]
pub struct Form {
    pub path: BezPath,
    /// The box around the path, without the line.
    pub around: Rect,
    pub rule: Fill,
    pub fill: Option<Paint>,
    pub line: Option<(Paint, Stroke)>,
}
#[derive(Debug)]
pub enum What {
    /// Painted by the elements in it, or not at all.
    Group,
    /// Never painted, nor anything in it: others use it by its name.
    Aside,
    Form(Form),
    Text(Text),
    Picture(Shown),
}
#[derive(Debug)]
pub struct Made {
    pub what: What,
    /// From the place of the element to that of the one it lies in.
    pub at: Affine,
    /// All that it paints, in the place of the one it lies in.
    pub bounds: Option<Rect>,
    pub faint: f32,
    /// Behind all of it.
    pub background: Option<Color>,
    /// What is outside of it is cut off.
    pub clip: Option<Rc<BezPath>>,
    pub filter: Option<Filter>,
    pub hits: Hits,
}

pub struct Maker {
    pub pictures: Pictures,
    /// The room for the drawing, which `100%` is.
    pub room: Rect,
}

fn real(element: &Element, name: &str) -> f64 {
    element.get(name).and_then(number).unwrap_or(0.0)
}
fn rect_of(element: &Element, room: Rect) -> Rect {
    let size = |name: &str, all: f64| match element.get(name) {
        Some(text) if text.ends_with('%') => number(text).unwrap_or(0.0) / 100.0 * all,
        text => text.and_then(number).unwrap_or(0.0),
    };
    let (x, y) = (real(element, "x"), real(element, "y"));
    Rect::new(
        x,
        y,
        x + size("width", room.width()),
        y + size("height", room.height()),
    )
}
fn path_of(element: &Element, room: Rect) -> Option<BezPath> {
    let points = || {
        let list = crate::values::numbers(element.get("points").unwrap_or(""));
        let mut path = BezPath::new();
        for (i, point) in list.as_chunks::<2>().0.iter().enumerate() {
            if i == 0 {
                path.move_to((point[0], point[1]));
            } else {
                path.line_to((point[0], point[1]));
            }
        }
        path
    };
    match element.tag.as_str() {
        "path" => BezPath::from_svg(element.get("d")?).ok(),
        "rect" => {
            let round = element.get("rx").or(element.get("ry")).and_then(number);
            let rect = rect_of(element, room);
            Some(match round {
                Some(round) if round > 0.0 => rect.to_rounded_rect(round).to_path(0.01),
                _ => rect.to_path(0.1),
            })
        }
        "circle" => {
            let middle = (real(element, "cx"), real(element, "cy"));
            Some(Circle::new(middle, real(element, "r")).to_path(0.01))
        }
        "polyline" => Some(points()),
        "polygon" => {
            let mut path = points();
            if !path.is_empty() {
                path.close_path();
            }
            Some(path)
        }
        _ => None,
    }
}

impl Maker {
    /// What lies in the element is made already.
    pub fn make(&mut self, tree: &Tree, id: Id, look: &Look, fonts: &mut Fonts) -> Made {
        let element = tree.get(id).expect("only an element that is there is made");
        let own = self.what(tree, element, look, fonts);
        let bounds = match &own {
            What::Aside => None,
            What::Group => element
                .children
                .iter()
                .filter_map(|child| tree.get(*child)?.made.as_ref()?.bounds)
                .reduce(|all, one| all.union(one)),
            What::Form(form) => {
                let wide = form.line.as_ref().map_or(0.0, |(_, pen)| reach(pen));
                Some(form.around.inflate(wide, wide))
            }
            What::Text(text) => Some(text.bounds),
            What::Picture(shown) => Some(shown.place),
        };
        let clip = self.clip(tree, element);
        let filter = filter(tree, element);
        let mut at = element.get("transform").map_or(Affine::IDENTITY, transform);
        if element.tag == "svg" {
            at *= Affine::translate((real(element, "x"), real(element, "y")));
        }
        let bounds = match (&clip, bounds) {
            (Some(clip), Some(bounds)) => {
                let both = clip.bounding_box().intersect(bounds);
                (both.width() >= 0.0 && both.height() >= 0.0).then_some(both)
            }
            (_, bounds) => bounds,
        };
        let spread = filter.as_ref().map(|(_, spread)| *spread);
        let bounds = bounds.map(|bounds| {
            let room = spread.unwrap_or(0.0);
            at.transform_rect_bbox(bounds.inflate(room, room))
        });
        let said = |name: &str| tree.sheet.value(tree, id, name);
        let background = said("background").and_then(|text| color(text, tree.is_dark()));
        let bounds = match background {
            Some(_) => Some(bounds.map_or(self.room, |bounds| bounds.union(self.room))),
            None => bounds,
        };
        Made {
            what: own,
            at,
            bounds,
            background,
            faint: said("opacity").and_then(number).unwrap_or(1.0) as f32,
            clip,
            filter: filter.map(|(filter, _)| filter),
            hits: look.hits,
        }
    }
    fn what(&mut self, tree: &Tree, element: &Element, look: &Look, fonts: &mut Fonts) -> What {
        match element.tag.as_str() {
            "g" | "a" | "svg" | "div" => What::Group,
            "text" => What::Text(lay(tree, element, look, fonts)),
            "image" => {
                let place = rect_of(element, self.room);
                let fits = element.get("preserveAspectRatio").unwrap_or("");
                match element.get("href") {
                    Some(address) => What::Picture(self.pictures.shown(address, place, fits)),
                    None => What::Aside,
                }
            }
            _ => match path_of(element, self.room) {
                Some(path) => What::Form(form(tree, path, look)),
                None => What::Aside,
            },
        }
    }
    fn clip(&self, tree: &Tree, element: &Element) -> Option<Rc<BezPath>> {
        if element.tag == "svg" && element.get("width").is_some() {
            let (wide, high) = (real(element, "width"), real(element, "height"));
            return Some(Rc::new(Rect::new(0.0, 0.0, wide, high).to_path(0.1)));
        }
        let name = crate::values::reference(element.get("clip-path")?)?;
        let mut all = BezPath::new();
        for child in &tree.get(tree.named(name)?)?.children {
            let Some(child) = tree.get(*child) else {
                continue;
            };
            if let Some(path) = path_of(child, self.room) {
                let at = child.get("transform").map_or(Affine::IDENTITY, transform);
                all.extend(at * path);
            }
        }
        Some(Rc::new(all))
    }
}

/// How far a line reaches from the middle of it. A sharp corner reaches farther than its sides.
fn reach(pen: &Stroke) -> f64 {
    let corner = match pen.join {
        vello_common::kurbo::Join::Miter => pen.miter_limit.min(4.0),
        _ => 1.5,
    };
    pen.width / 2.0 * corner
}

fn form(tree: &Tree, path: BezPath, look: &Look) -> Form {
    let line = (look.pen.width > 0.0)
        .then(|| paint(tree, &look.stroke, look.stroke_faint))
        .flatten();
    let mut pen = look.pen.clone();
    // A line that is drawn all of nothing is a whole one
    if pen.dash_pattern.iter().sum::<f64>() <= 0.0 {
        pen.dash_pattern.clear();
    }
    Form {
        around: path.bounding_box(),
        path,
        rule: look.rule,
        fill: paint(tree, &look.fill, look.fill_faint),
        line: line.map(|line| (line, pen)),
    }
}

pub fn paint(tree: &Tree, ink: &Ink, faint: f32) -> Option<Paint> {
    match ink {
        Ink::None => None,
        Ink::Color(color) => Some(Paint::Color(color.multiply_alpha(faint))),
        Ink::Named(name) => {
            let named = tree.get(tree.named(name)?)?;
            let is_round = named.tag == "radialGradient";
            if !is_round && named.tag != "linearGradient" {
                return Some(Paint::Pattern(name.clone()));
            }
            let at = |x: &str, y: &str| (real(named, x), real(named, y));
            let stops: Vec<(f32, Color)> = named
                .children
                .iter()
                .filter_map(|stop| {
                    let stop = tree.get(*stop)?;
                    let color = color(stop.get("stop-color")?, tree.is_dark());
                    let color = color.unwrap_or(Color::TRANSPARENT).multiply_alpha(faint);
                    let seen = stop.get("stop-opacity").and_then(number).unwrap_or(1.0);
                    let color = color.multiply_alpha(seen as f32);
                    Some((real(stop, "offset") as f32, color))
                })
                .collect();
            let gradient = if is_round {
                Gradient::new_radial((0.5, 0.5), 0.5)
            } else {
                Gradient::new_linear(at("x1", "y1"), at("x2", "y2"))
            };
            Some(Paint::Gradient(Rc::new(gradient.with_stops(&stops[..]))))
        }
    }
}

/// The filter that the element is seen through, and how far it spreads what is painted.
fn filter(tree: &Tree, element: &Element) -> Option<(Filter, f64)> {
    let name = crate::values::reference(element.get("filter")?)?;
    let part = *tree.get(tree.named(name)?)?.children.first()?;
    let part = tree.get(part)?;
    let blur = real(part, "stdDeviation");
    let std_deviation = blur as f32;
    let (dx, dy) = (real(part, "dx"), real(part, "dy"));
    let primitive = match part.tag.as_str() {
        "feGaussianBlur" => FilterPrimitive::GaussianBlur {
            std_deviation_x: std_deviation,
            std_deviation_y: std_deviation,
            edge_mode: EdgeMode::None,
        },
        "feDropShadow" => FilterPrimitive::DropShadow {
            dx: dx as f32,
            dy: dy as f32,
            std_deviation,
            color: color(part.get("flood-color")?, tree.is_dark())?.multiply_alpha(real(
                part,
                "flood-opacity",
            )
                as f32),
            edge_mode: EdgeMode::None,
        },
        _ => return None,
    };
    let spread = blur * 3.0 + dx.abs().max(dy.abs());
    Some((Filter::from_primitive(primitive), spread))
}
