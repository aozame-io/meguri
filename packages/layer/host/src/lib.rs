//! A drawing over the page of a web view. The page says what is in it, as SVG, and it is painted here with the graphics card on a
//! board of its own (`board/`), which lies over the web view in the same window. The board is cut where something of the page has to be
//! seen or pressed. The other side of it is `src/index.ts`.
//!
//! The window has little to do: it makes a `Layer`, gives the page its `script`, and hands on what the page says (`ears`).
#![expect(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "sizes on a screen are small, and the graphics card takes smaller numbers than the page"
)]
mod board;
mod fonts;
mod hand;
mod hitting;
mod layers;
mod look;
mod made;
mod painting;
mod pictures;
mod screen;
mod sheet;
mod talk;
mod text;
mod textures;
mod tree;
mod values;

pub use board::Within;

use board::{Board, News};
use fonts::Fonts;
use hand::{Hand, Moved};
use hitting::{cursor_over, hit};
use layers::Place;
use made::Maker;
use pictures::Pictures;
use screen::Screen;
use std::cell::RefCell;
use std::error::Error;
use std::rc::Rc;
use talk::Asked;
use tree::Tree;
use vello_common::kurbo::{Point, Rect};

/// The page that the drawing lies over.
pub trait View {
    /// Runs it in the page.
    fn run(&self, script: &str);
    /// Gives it the keyboard: letters are typed in the page, also those for the drawing.
    fn focus(&self);
}

struct Drawing {
    tree: Tree,
    fonts: Fonts,
    maker: Maker,
    hand: Hand,
    place: Place,
    // Before the board: it paints there until it is gone
    screen: Screen,
    board: Board,
    view: Option<Box<dyn View>>,
}
impl Drawing {
    fn hear(&mut self, all: Vec<Asked>) {
        let mut is_changed = false;
        for mut asked in all {
            is_changed |= self.tree.hear(&mut asked) || self.act(asked);
        }
        if is_changed {
            self.draw();
        }
        self.go_on();
    }
    /// `true` when it has to be drawn anew.
    fn act(&mut self, asked: Asked) -> bool {
        match asked {
            Asked::Begin => {
                self.tree = Tree::default();
                self.hand = Hand::default();
            }
            Asked::Place(place) => {
                self.place = place;
                self.board.put(place);
            }
            Asked::Over(over) => self.board.cut(over),
            Asked::Veil(veil) => self.screen.veil = veil,
            Asked::Pointer(kind, button, [x, y, dx, dy], held) => {
                let at = Point::new(x, y);
                self.moved(match kind.as_str() {
                    "down" => Moved::Down(at, button, held),
                    "up" => Moved::Up(at, button, held),
                    "wheel" => Moved::Wheel(at, dx, dy, held),
                    _ => Moved::To(at, held),
                });
                return false;
            }
            Asked::Done => {
                self.hand.done();
                return false;
            }
            _ => return false,
        }
        true
    }
    fn draw(&mut self) {
        let [_, _, width, height] = self.place;
        let scale = self.board.scale();
        let dots = |size: f64| (size * scale).round().max(1.0) as u32;
        self.screen.fit(dots(width), dots(height));
        let room = Rect::new(0.0, 0.0, width, height);
        if self.maker.room != room {
            self.maker.room = room;
            // A part may be as large as the drawing
            self.tree.forget_all();
        }
        self.tree.settle(&mut self.fonts, &mut self.maker);
        if let Err(error) = self.screen.draw(&self.tree, &self.fonts, scale) {
            eprintln!("layer: a frame cannot be drawn: {error}");
        }
        // What belongs to the frame is cut with it
        self.board.settle();
        self.point();
    }
    fn point(&self) {
        let on = hit(&self.tree, self.hand.at());
        self.board.point(cursor_over(&self.tree, on));
    }
    fn moved(&mut self, moved: Moved) {
        if matches!(moved, Moved::Down(..))
            && let Some(view) = &self.view
        {
            view.focus();
        }
        self.tree.settle(&mut self.fonts, &mut self.maker);
        let tree = &self.tree;
        self.hand.moved(moved, |at| hit(tree, at));
        self.point();
        self.go_on();
    }
    fn go_on(&mut self) {
        while let Some(told) = self.hand.next() {
            if let (Some(view), Ok(told)) = (&self.view, serde_json::to_string(&told)) {
                view.run(&format!("drawingLayer.tell?.({told})"));
            }
        }
    }
    fn news(&mut self, news: News) {
        match news {
            News::Moved(moved) => self.moved(moved),
            News::Shown => self.draw(),
        }
    }
}

/// The board is gone with this, and has to be before the window is.
pub struct Layer {
    drawing: Rc<RefCell<Drawing>>,
    pass: String,
}
impl Layer {
    /// `pass`: a word that only the page of the window is given, and no other site in it.
    ///
    /// # Errors
    ///
    /// When no graphics card can draw, or there is no place for the board. The page has to paint the drawing itself then.
    pub fn new(within: &Within, language: &str, pass: &str) -> Result<Self, Box<dyn Error>> {
        let board = Board::new(within)?;
        let drawing = Drawing {
            tree: Tree::default(),
            fonts: Fonts::new(language),
            maker: Maker {
                pictures: Pictures::default(),
                room: Rect::ZERO,
            },
            hand: Hand::default(),
            place: [0.0; 4],
            screen: Screen::new(&board)?,
            board,
            view: None,
        };
        let drawing = Rc::new(RefCell::new(drawing));
        let own = Rc::downgrade(&drawing);
        drawing.borrow().board.hear(Box::new(move |news| {
            // The system may tell of the board while it is being changed. That is no news
            if let Some(drawing) = own.upgrade()
                && let Ok(mut drawing) = drawing.try_borrow_mut()
            {
                drawing.news(news);
            }
        }));
        Ok(Self {
            drawing,
            pass: pass.to_owned(),
        })
    }
    /// To be run in the page before anything else there.
    #[must_use]
    pub fn script(&self) -> String {
        let pass = &self.pass;
        format!(
            "Object.defineProperty(globalThis, 'drawingLayer', {{ value: {{ say: ((ipc) => (words) => ipc.postMessage('{pass}' + words))(window.ipc) }} }});"
        )
    }
    /// For what the page says with `ipc.postMessage`.
    pub fn ears(&self) -> impl Fn(&str) + 'static {
        let (drawing, pass) = (Rc::downgrade(&self.drawing), self.pass.clone());
        move |said| {
            let (Some(drawing), Some(words)) = (drawing.upgrade(), said.strip_prefix(&pass)) else {
                return;
            };
            match serde_json::from_str(words) {
                Ok(all) => drawing.borrow_mut().hear(all),
                Err(error) => eprintln!("layer: the page said what nobody knows: {error}"),
            }
        }
    }
    /// Puts the board over the page, which is there now.
    pub fn lay_over(&self, view: impl View + 'static) {
        let mut drawing = self.drawing.borrow_mut();
        drawing.board.raise();
        drawing.view = Some(Box::new(view));
    }
}
