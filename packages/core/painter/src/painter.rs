//! What the page calls.
use crate::painting::{Drawer, Full, Painting};
use crate::parts::{Part, Spot};
use crate::reading::Reader;
use std::collections::HashMap;
use vello_common::TextureId;
use vello_common::kurbo::{Affine, Rect, Vec2};
use vello_gpu::{
    RenderSettings, Resources, Scene, WebGlRenderOptions, WebGlRenderTarget, WebGlRenderer,
    WebGlTextureBindings,
};
use wasm_bindgen::prelude::wasm_bindgen;
use web_sys::{HtmlCanvasElement, WebGlTexture};

#[wasm_bindgen]
extern "C" {
    /// `Stamps` in `stamps.ts`.
    pub type Stamps;
    /// Draws the part (left, top, right, bottom) of the letters or the picture with that number, with so many dots to a unit. Gives the
    /// texture, the place on it (left, top, right, bottom), its left upper corner in the drawing, and how many dots to a unit it got.
    /// One number alone: there is nothing to see. None: there is no room.
    #[wasm_bindgen(method)]
    fn draw(this: &Stamps, number: u32, scale: f64, part: &[f64]) -> Vec<f64>;
}

struct Asking<'a> {
    stamps: &'a Stamps,
    round: u32,
}
impl Drawer for Asking<'_> {
    #[expect(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "places on a texture, which are small"
    )]
    fn drawn(&mut self, number: u32, scale: f64, part: Rect) -> Option<Spot> {
        let place = [part.x0, part.y0, part.x1, part.y1];
        let said = self.stamps.draw(number, scale, &place);
        let empty = Spot {
            round: self.round,
            scale,
            dots: scale,
            part,
            page: 0,
            on: None,
            corner: (0.0, 0.0),
        };
        match said[..] {
            [] => None,
            [page, left, top, right, bottom, x, y, dots] => Some(Spot {
                page: page as u32,
                on: Some([left as u16, top as u16, right as u16, bottom as u16]),
                corner: (x, y),
                dots,
                ..empty
            }),
            _ => Some(empty),
        }
    }
}

#[wasm_bindgen]
pub struct Painter {
    renderer: WebGlRenderer,
    resources: Resources,
    scene: Scene,
    textures: WebGlTextureBindings,
    things: HashMap<u32, Part>,
    /// The numbers of the things that are painted, from the back to the front.
    order: Vec<u32>,
    round: u32,
}

#[wasm_bindgen]
impl Painter {
    /// Nothing where the browser has no WebGL2 for it.
    pub fn begin(canvas: &HtmlCanvasElement) -> Option<Self> {
        let made = WebGlRenderer::new_with(canvas, RenderSettings::default(), true);
        let (renderer, resources) = made.ok()?;
        Some(Self {
            renderer,
            resources,
            scene: Scene::new(1, 1),
            textures: WebGlTextureBindings::new(),
            things: HashMap::new(),
            order: vec![],
            round: 0,
        })
    }
    /// Things that are new, or look another way. `false` when one of them cannot be read.
    pub fn bring(&mut self, numbers: &[f64], texts: &str) -> bool {
        let mut reader = Reader::new(numbers, texts);
        loop {
            match reader.thing() {
                Ok(Some((number, part))) => self.things.insert(number, part),
                Ok(None) => return true,
                Err(_) => return false,
            };
        }
    }
    pub fn drop_things(&mut self, numbers: &[u32]) {
        for number in numbers {
            self.things.remove(number);
        }
    }
    pub fn order(&mut self, numbers: Vec<u32>) {
        self.order = numbers;
    }
    /// The texture that the stamps with this page are on.
    pub fn page(&mut self, page: u32, texture: WebGlTexture, width: u16, height: u16) {
        self.textures
            .insert(TextureId(page.into()), texture, width, height);
    }
    /// The stamps are not where they were: each has to be drawn again.
    pub fn forget_stamps(&mut self) {
        self.round += 1;
    }
    /// The boxes (left, top, right, bottom) of the things with these numbers.
    pub fn boxes(&self, numbers: &[u32]) -> Vec<f64> {
        let known = numbers.iter().filter_map(|number| self.things.get(number));
        known
            .flat_map(|Part { bounds, .. }| [bounds.x0, bounds.y0, bounds.x1, bounds.y1])
            .collect()
    }
    /// Puts what is seen together, for a screen of `size` dots and a view with `at`: the scale, and where the zero of the drawing is, in
    /// dots. `area` is the part of the screen that is painted: left, top, width and height. `now` is the time for what moves, and left out
    /// where nothing does. Says whether something moves, or, for a part, whether that cannot be painted alone; nothing when there is no
    /// room for all stamps.
    pub fn lay(
        &mut self,
        stamps: &Stamps,
        size: &[u16],
        at: &[f64],
        area: &[u16],
        is_quick: bool,
        now: Option<f64>,
    ) -> Option<bool> {
        let (&[wide, high], &[scale, x, y], &[left, top, width, height]) = (size, at, area) else {
            return None;
        };
        if (self.scene.width(), self.scene.height()) == (width, height) {
            self.scene.reset();
        } else {
            self.scene = Scene::new(width, height);
        }
        let is_whole = (width, height) == (wide, high);
        let from = (-f64::from(left), -f64::from(top));
        let mut painting = Painting {
            scene: &mut self.scene,
            drawer: &mut Asking {
                stamps,
                round: self.round,
            },
            sight: Rect::new(0.0, 0.0, wide.into(), high.into()) + Vec2::from(from),
            area: Rect::new(0.0, 0.0, width.into(), height.into()),
            is_quick,
            round: self.round,
            now,
            is_moving: false,
            is_blurred: false,
        };
        let at = Affine::translate((x + from.0, y + from.1)) * Affine::scale(scale);
        let mut seen = self
            .order
            .iter()
            .filter_map(|number| self.things.get(number));
        match seen.try_for_each(|part| painting.part(part, at)) {
            Ok(()) => Some(painting.is_moving || (!is_whole && painting.is_blurred)),
            Err(Full) => None,
        }
    }
    /// Paints what was laid, with its left upper corner there, and nothing around it. The stamps are on their textures now. `false` when
    /// it cannot be done.
    pub fn paint(&mut self, left: i32, top: i32) -> bool {
        let mut options = WebGlRenderOptions::default();
        options.offset = (left, top);
        self.renderer
            .render(
                &self.scene,
                &mut self.resources,
                WebGlRenderTarget::DrawingBuffer,
                &self.textures,
                options,
            )
            .is_ok()
    }
}
