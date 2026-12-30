//! What a thing is made of, ready to be painted again for each frame.
use std::cell::Cell;
use vello_common::filter_effects::{EdgeMode, Filter, FilterPrimitive};
use vello_common::kurbo::{Affine, BezPath, Join, Rect, Shape, Stroke};
use vello_common::peniko::{Color, Fill, Gradient, Mix};

/// What a line or an area is painted with.
#[derive(Clone, Debug)]
pub enum Paint {
    Color(Color),
    /// Along the box of the path that it is on: its corner is 0, 0 and the one across is 1, 1.
    Gradient(Box<Gradient>),
}
/// Dashes that move along their line for good.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Flow {
    /// How far they go until they lie as before.
    pub period: f64,
    /// How long that takes, in milliseconds.
    pub time: f64,
    pub wait: f64,
    pub is_back: bool,
}
impl Flow {
    /// Where the dashes begin at that time.
    #[must_use]
    pub fn offset(&self, now: f64) -> f64 {
        let part = ((now - self.wait) / self.time).rem_euclid(1.0);
        self.period * if self.is_back { part } else { 1.0 - part }
    }
}
#[derive(Debug)]
pub struct Line {
    pub paint: Paint,
    pub pen: Stroke,
    pub flow: Option<Flow>,
}
#[derive(Debug)]
pub struct Form {
    pub path: BezPath,
    /// The box around the path, without the line.
    pub around: Rect,
    pub rule: Fill,
    pub fill: Option<Paint>,
    pub line: Option<Line>,
}
impl Form {
    #[must_use]
    pub fn new(path: BezPath, rule: Fill, fill: Option<Paint>, line: Option<Line>) -> Self {
        Self {
            around: path.bounding_box(),
            path,
            rule,
            fill,
            line,
        }
    }
}
/// Where the browser has drawn a stamp.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Spot {
    /// The textures are begun anew when they are full. What was on them before is gone.
    pub round: u32,
    /// How many dots to a unit were asked for, and how many there are: a very large one gets less.
    pub scale: f64,
    pub dots: f64,
    /// The part of it that was drawn.
    pub part: Rect,
    pub page: u32,
    /// Its place on the texture, in dots: left, top, right and bottom. Nothing where nothing is to be seen.
    pub on: Option<[u16; 4]>,
    /// Its left upper corner in the drawing.
    pub corner: (f64, f64),
}
/// Something that the browser draws: letters, or a picture.
#[derive(Debug)]
pub struct Stamp {
    pub number: u32,
    /// How large its letters are. Smaller ones than can be read are left out.
    pub size: Option<f64>,
    pub spot: Cell<Option<Spot>>,
}
#[derive(Debug)]
pub struct Group {
    pub parts: Vec<Part>,
    /// From the place of what lies in it to the place that it lies in.
    pub at: Affine,
    pub faint: f32,
    /// How its colors mix with those below it.
    pub mix: Mix,
    /// What is outside of it is cut off.
    pub clip: Option<(BezPath, Fill)>,
    pub filter: Option<Filter>,
}
impl Group {
    /// Whether it, or something in it, is blurred.
    #[must_use]
    pub fn has_filter(&self) -> bool {
        self.filter.is_some()
            || self.parts.iter().any(|part| match &part.what {
                What::Group(group) => group.has_filter(),
                _ => false,
            })
    }
}
impl Default for Group {
    fn default() -> Self {
        Self {
            parts: vec![],
            at: Affine::IDENTITY,
            faint: 1.0,
            mix: Mix::Normal,
            clip: None,
            filter: None,
        }
    }
}
#[derive(Debug)]
pub enum What {
    Group(Group),
    Form(Form),
    Stamp(Stamp),
}
#[derive(Debug)]
pub struct Part {
    pub what: What,
    /// All that it paints, in the place that it lies in.
    pub bounds: Rect,
}

/// How far a line reaches from the middle of it. A sharp corner reaches farther than its sides.
fn reach(pen: &Stroke) -> f64 {
    let corner = match pen.join {
        Join::Miter => pen.miter_limit.max(1.5),
        _ => 1.5,
    };
    pen.width / 2.0 * corner
}
/// How far what is painted spreads.
#[must_use]
pub fn spread(filter: &Filter) -> f64 {
    let primitives = filter.graph.primitives();
    primitives.iter().fold(0.0, |most: f64, one| {
        most.max(match one {
            FilterPrimitive::GaussianBlur {
                std_deviation_x, ..
            } => f64::from(*std_deviation_x) * 3.0,
            FilterPrimitive::DropShadow {
                dx,
                dy,
                std_deviation,
                ..
            } => f64::from(std_deviation * 3.0 + dx.abs().max(dy.abs())),
            _ => 0.0,
        })
    })
}
#[must_use]
pub fn blur(std_deviation: f32) -> Filter {
    Filter::from_primitive(FilterPrimitive::GaussianBlur {
        std_deviation_x: std_deviation,
        std_deviation_y: std_deviation,
        edge_mode: EdgeMode::None,
    })
}
#[must_use]
pub fn shadow([dx, dy, std_deviation]: [f32; 3], color: Color) -> Filter {
    Filter::from_primitive(FilterPrimitive::DropShadow {
        dx,
        dy,
        std_deviation,
        color,
        edge_mode: EdgeMode::None,
    })
}

impl From<Form> for Part {
    fn from(form: Form) -> Self {
        let wide = form.line.as_ref().map_or(0.0, |line| reach(&line.pen));
        Self {
            bounds: form.around.inflate(wide, wide),
            what: What::Form(form),
        }
    }
}
impl From<Group> for Part {
    fn from(group: Group) -> Self {
        let inside = group.parts.iter().map(|part| part.bounds);
        let inside = inside.reduce(|all, one| all.union(one));
        let mut bounds = inside.unwrap_or(Rect::ZERO);
        if let Some(filter) = &group.filter {
            let room = spread(filter);
            bounds = bounds.inflate(room, room);
        }
        if let Some((clip, _)) = &group.clip {
            bounds = bounds.intersect(clip.bounding_box());
        }
        Self {
            bounds: group.at.transform_rect_bbox(bounds),
            what: What::Group(group),
        }
    }
}
