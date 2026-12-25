//! On Linux: a window of X11 within the one of GTK, which GTK is not told of. Where GTK knows of a window over the web view, it
//! leaves out what is behind it, and the web view waits for ever for its frame to be seen. The keyboard never comes here, so GTK gives
//! it to the web view. With Wayland there are no such windows, and the program has to run through `XWayland`.
use super::{Hear, Laid, News};
use crate::hand::Moved;
use crate::layers::{Patch, Place, strips};
use crate::talk::Held;
use gdkx11::X11Window;
use gtk::glib::{self, ControlFlow, IOCondition, SourceId};
use gtk::prelude::*;
use raw_window_handle::{RawDisplayHandle, RawWindowHandle, XcbDisplayHandle, XcbWindowHandle};
use std::cell::{Cell, RefCell};
use std::error::Error;
use std::ffi::c_void;
use std::num::NonZeroU32;
use std::os::fd::AsRawFd;
use std::ptr::NonNull;
use std::rc::Rc;
use vello_common::kurbo::Point;
use x11rb::connection::Connection;
use x11rb::cursor::Handle as Cursors;
use x11rb::protocol::Event;
use x11rb::protocol::shape::{ConnectionExt as _, SK, SO};
use x11rb::protocol::xproto::{
    ChangeWindowAttributesAux, ClipOrdering, ConfigureWindowAux, ConnectionExt as _,
    CreateWindowAux, EventMask, KeyButMask, Rectangle, StackMode, WindowClass,
};
use x11rb::resource_manager;
use x11rb::rust_connection::RustConnection;
use x11rb::xcb_ffi::XCBConnection;

/// The box that has the web view in it, in a window that is on the screen already.
pub type Within = gtk::Box;

/// How far one step of a wheel goes, as in the web view.
const STEP: f64 = 50.0;

pub struct Board {
    outer: gtk::gdk::Window,
    server: Rc<RustConnection>,
    /// For the graphics card, which reads from it whenever it likes: a wire of its own, or it would take the news of the hand from us.
    card: XCBConnection,
    /// The number of the window on the server.
    number: u32,
    cursors: Cursors,
    laid: RefCell<Laid>,
    ears: Cell<Option<SourceId>>,
    /// Deals with what the server has told.
    turn: RefCell<Option<Rc<dyn Fn()>>>,
}

fn held(state: KeyButMask) -> Held {
    Held {
        shift: state.contains(KeyButMask::SHIFT),
        ctrl: state.contains(KeyButMask::CONTROL),
        meta: state.contains(KeyButMask::MOD4),
        alt: state.contains(KeyButMask::MOD1),
    }
}
/// `scale`: how many dots there are to a unit of the page.
fn news(event: &Event, scale: f64) -> Option<News> {
    let at = |x: i16, y: i16| Point::new(f64::from(x) / scale, f64::from(y) / scale);
    let moved = match event {
        Event::MotionNotify(event) => {
            Moved::To(at(event.event_x, event.event_y), held(event.state))
        }
        Event::ButtonPress(event) => {
            let (at, held) = (at(event.event_x, event.event_y), held(event.state));
            match event.detail {
                1..=3 => Moved::Down(at, event.detail - 1, held),
                4 => Moved::Wheel(at, 0.0, -STEP, held),
                5 => Moved::Wheel(at, 0.0, STEP, held),
                6 => Moved::Wheel(at, -STEP, 0.0, held),
                7 => Moved::Wheel(at, STEP, 0.0, held),
                _ => return None,
            }
        }
        Event::ButtonRelease(event) if (1..=3).contains(&event.detail) => Moved::Up(
            at(event.event_x, event.event_y),
            event.detail - 1,
            held(event.state),
        ),
        Event::LeaveNotify(_) => Moved::Left,
        Event::Expose(event) if event.count == 0 => return Some(News::Shown),
        _ => return None,
    };
    Some(News::Moved(moved))
}
fn raise(server: &RustConnection, number: u32) {
    let up = ConfigureWindowAux::new().stack_mode(StackMode::ABOVE);
    let _ = server.configure_window(number, &up);
    let _ = server.flush();
}
/// The surface asks for the screen of the window, and there is only one with GTK.
const SCREEN: usize = 0;

impl Board {
    pub fn new(within: &Within) -> Result<Self, Box<dyn Error>> {
        let outer = within.window().ok_or("the window is not there yet")?;
        let on_server = outer.clone().downcast::<X11Window>();
        let on_server = on_server.map_err(|_| "only X11 has windows in a window")?;
        let parent = u32::try_from(on_server.xid())?;
        let (server, _) = x11rb::connect(None)?;
        let known = resource_manager::new_from_default(&server)?;
        let cursors = Cursors::new(&server, SCREEN, &known)?.reply()?;
        let number = server.generate_id()?;
        let hears = EventMask::POINTER_MOTION
            | EventMask::BUTTON_PRESS
            | EventMask::BUTTON_RELEASE
            | EventMask::LEAVE_WINDOW
            | EventMask::EXPOSURE;
        server
            .create_window(
                x11rb::COPY_FROM_PARENT as u8,
                number,
                parent,
                0,
                0,
                1,
                1,
                0,
                WindowClass::INPUT_OUTPUT,
                x11rb::COPY_FROM_PARENT,
                &CreateWindowAux::new().event_mask(hears),
            )?
            .check()?;
        // GTK gives the web view a window of its own once letters are typed there, and puts it on top
        let hears = ChangeWindowAttributesAux::new().event_mask(EventMask::SUBSTRUCTURE_NOTIFY);
        server.change_window_attributes(parent, &hears)?.check()?;
        Ok(Self {
            outer,
            server: Rc::new(server),
            card: XCBConnection::connect(None)?.0,
            number,
            cursors,
            laid: RefCell::default(),
            ears: Cell::default(),
            turn: RefCell::default(),
        })
    }
    pub fn hear(&self, hear: Hear) {
        let (server, outer, number) = (self.server.clone(), self.outer.clone(), self.number);
        let turn = move || {
            while let Ok(Some(event)) = server.poll_for_event() {
                if matches!(&event, Event::MapNotify(other) if other.window != number) {
                    raise(&server, number);
                }
                if let Some(news) = news(&event, outer.scale_factor().into()) {
                    hear(news);
                }
            }
        };
        let turn: Rc<dyn Fn()> = Rc::new(turn);
        let wire = self.server.stream().as_raw_fd();
        let on_wire = turn.clone();
        let ears = glib_unix::unix_fd_add_local(wire, IOCondition::IN, move |_, _| {
            on_wire();
            ControlFlow::Continue
        });
        self.ears.set(Some(ears));
        *self.turn.borrow_mut() = Some(turn);
    }
    pub fn handles(&self) -> Result<(Option<RawDisplayHandle>, RawWindowHandle), Box<dyn Error>> {
        let server = self.card.get_raw_xcb_connection().cast::<c_void>();
        let number = NonZeroU32::new(self.number).ok_or("the window has no number")?;
        let screen = i32::try_from(SCREEN)?;
        Ok((
            Some(XcbDisplayHandle::new(NonNull::new(server), screen).into()),
            XcbWindowHandle::new(number).into(),
        ))
    }
    pub fn scale(&self) -> f64 {
        self.outer.scale_factor().into()
    }
    pub fn raise(&self) {
        raise(&self.server, self.number);
    }
    pub fn put(&self, place: Place) {
        let mut laid = self.laid.borrow_mut();
        // Before the first place there is nothing to see
        if !std::mem::replace(&mut laid.is_shown, true) {
            let _ = self.server.map_window(self.number);
        }
        laid.place = place;
        laid.is_cut = false;
        let [left, top, width, height] = place.map(|at| (at * self.scale()).round() as i32);
        let to = ConfigureWindowAux::new()
            .x(left)
            .y(top)
            .width(width.max(1) as u32)
            .height(height.max(1) as u32);
        // What the server is asked it does. When it is gone, so is the whole window
        let _ = self.server.configure_window(self.number, &to);
        let _ = self.server.flush();
    }
    pub fn cut(&self, over: Vec<Patch>) {
        let mut laid = self.laid.borrow_mut();
        laid.over = over;
        laid.is_cut = false;
    }
    /// Cuts anew what has changed, right after the drawing that belongs to it is on the screen.
    pub fn settle(&self) {
        // What was read from the wire while the frame was drawn does not wake anybody
        if let Some(turn) = self.turn.borrow().clone() {
            glib::idle_add_local_once(move || turn());
        }
        let mut laid = self.laid.borrow_mut();
        if std::mem::replace(&mut laid.is_cut, true) {
            return;
        }
        let [left, top, width, height] = laid.place;
        let all = |patches: &[Patch]| -> Vec<Rectangle> {
            let strips = patches
                .iter()
                .flat_map(|one| strips(*one, (left, top), self.scale()));
            strips
                .map(|strip| Rectangle {
                    // Neither is larger than a window can be
                    x: strip.left as i16,
                    y: strip.top as i16,
                    width: strip.width as u16,
                    height: strip.height as u16,
                })
                .collect()
        };
        let set = |how, what: Vec<Rectangle>| {
            let order = ClipOrdering::UNSORTED;
            let _ =
                self.server
                    .shape_rectangles(how, SK::BOUNDING, order, self.number, 0, 0, &what);
        };
        set(SO::SET, all(&[[left, top, width, height, 0.0]]));
        set(SO::SUBTRACT, all(&laid.over));
        let _ = self.server.flush();
    }
    /// `cursor`: its name in CSS, which the themes know too.
    pub fn point(&self, cursor: &str) {
        let mut laid = self.laid.borrow_mut();
        if laid.cursor == cursor {
            return;
        }
        cursor.clone_into(&mut laid.cursor);
        if let Ok(cursor) = self.cursors.load_cursor(&*self.server, cursor) {
            let change = ChangeWindowAttributesAux::new().cursor(cursor);
            let _ = self.server.change_window_attributes(self.number, &change);
            let _ = self.server.flush();
        }
    }
}
impl Drop for Board {
    fn drop(&mut self) {
        if let Some(ears) = self.ears.take() {
            ears.remove();
        }
        let _ = self.server.destroy_window(self.number);
        let _ = self.server.flush();
    }
}
