//! A page of the system's browser that fills the window, and the drawing of the graphics card in a window of its own within.
//! Nothing here is transparent: the upper of the two is cut where the lower one is to be seen (`layers.rs`).
use crate::layers::{Patch, Place, Strip, strips};
use crate::talk::{Asked, Told};
use gtk::prelude::WidgetExt;
use std::borrow::Cow;
use std::cell::RefCell;
use std::error::Error;
use std::path::{Component, Path, PathBuf};
use std::rc::Rc;
use std::time::{Duration, Instant, UNIX_EPOCH};
use winit::dpi::{LogicalSize, PhysicalPosition, PhysicalSize};
use winit::event_loop::{ActiveEventLoop, ControlFlow};
use winit::raw_window_handle::{HasWindowHandle, RawWindowHandle};
use winit::window::{Window, WindowAttributes};
use wry::http::{Request, Response};
use wry::{Rect, WebView, WebViewBuilder, WebViewExtUnix};
use x11rb::connection::Connection;
use x11rb::protocol::Event;
use x11rb::protocol::shape::{self, ConnectionExt as _};
use x11rb::protocol::xproto::{
    ChangeWindowAttributesAux, ClipOrdering, ConfigureWindowAux, ConnectionExt as _, EventMask,
    InputFocus, NotifyDetail, Rectangle, StackMode,
};
use x11rb::rust_connection::RustConnection;

/// How often the page is looked after. GTK has a loop of its own, which waits here for the one of the window.
const TURN: Duration = Duration::from_millis(1);

/// Before the first window. Both sides must speak of the same kind of windows.
pub fn prepare() -> Result<(), Box<dyn Error>> {
    gtk::gdk::set_allowed_backends("x11");
    gtk::init()?;
    winit::platform::x11::register_xlib_error_hook(Box::new(|_, error| {
        // SAFETY: winit gives the error that Xlib has just told it of
        let code = unsafe { (*error.cast::<x11_dl::xlib::XErrorEvent>()).error_code };
        // GLX tells of a window that is not its own
        code == 170
    }));
    Ok(())
}

struct Made {
    window: Window,
    web: WebView,
    /// To cut windows, which winit does not.
    server: RustConnection,
    /// The numbers that the windows have there.
    page: u32,
    drawing: u32,
}
pub struct Page {
    folder: PathBuf,
    file: Option<PathBuf>,
    /// Whether the drawing lies below the page.
    is_below: bool,
    asked: Rc<RefCell<Vec<Vec<Asked>>>>,
    made: Option<Made>,
    place: Place,
    over: Vec<Patch>,
    is_cut: bool,
}

fn number_of(window: &Window) -> Result<u32, Box<dyn Error>> {
    match window.window_handle()?.as_raw() {
        RawWindowHandle::Xlib(window) => Ok(u32::try_from(window.window)?),
        _ => Err("only X11 can be used here".into()),
    }
}
fn whole(size: PhysicalSize<u32>) -> Rect {
    Rect {
        position: PhysicalPosition::new(0, 0).into(),
        size: size.into(),
    }
}
fn kind_of(path: &Path) -> &'static str {
    match path.extension().and_then(|kind| kind.to_str()) {
        Some("html") => "text/html",
        Some("js") => "text/javascript",
        Some("css") => "text/css",
        Some("woff2") => "font/woff2",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        _ => "application/octet-stream",
    }
}
/// The files of the page, and the one that the window was begun with. No other can be read.
fn answer(folder: &Path, file: Option<&Path>, asked: &str) -> Response<Cow<'static, [u8]>> {
    let name = Path::new(asked.trim_start_matches('/'));
    let is_within = name
        .components()
        .all(|part| matches!(part, Component::Normal(_)));
    let path = match file {
        Some(file) if asked == "/_file" => Some(file.to_owned()),
        _ => is_within.then(|| folder.join(name)),
    };
    let read = path.and_then(|path| Some((std::fs::read(&path).ok()?, path)));
    let Some((bytes, path)) = read else {
        let mut none = Response::new(Cow::from(vec![]));
        *none.status_mut() = wry::http::StatusCode::NOT_FOUND;
        return none;
    };
    let changed = std::fs::metadata(&path)
        .and_then(|about| about.modified())
        .ok();
    let changed = changed.and_then(|at| at.duration_since(UNIX_EPOCH).ok());
    Response::builder()
        .header("content-type", kind_of(&path))
        .header(
            "x-changed",
            changed.unwrap_or_default().as_millis().to_string(),
        )
        .body(Cow::from(bytes))
        .unwrap_or_default()
}

impl Page {
    pub fn new(folder: PathBuf, file: Option<PathBuf>, is_below: bool) -> Self {
        Self {
            folder,
            file,
            is_below,
            asked: Rc::default(),
            made: None,
            place: [0.0, 0.0, 1.0, 1.0],
            over: vec![],
            is_cut: true,
        }
    }
    /// The window that everything is in.
    pub fn window(&self) -> Option<&Window> {
        Some(&self.made.as_ref()?.window)
    }
    /// Makes the window with the page, and gives the one for the drawing.
    pub fn begin(
        &mut self,
        events: &ActiveEventLoop,
        about: WindowAttributes,
    ) -> Result<Window, Box<dyn Error>> {
        let window = events.create_window(about)?;
        let asked = self.asked.clone();
        let (folder, file) = (self.folder.clone(), self.file.clone());
        let name = file.as_deref().and_then(Path::file_name);
        let name = serde_json::to_string(&name.map(|name| name.to_string_lossy()))?;
        let size = window.inner_size().to_logical::<f64>(window.scale_factor());
        let titled = self.asked.clone();
        let web = WebViewBuilder::new()
            .with_document_title_changed_handler(move |title| {
                titled.borrow_mut().push(vec![Asked::Title(title)]);
            })
            .with_bounds(whole(window.inner_size()))
            .with_custom_protocol("app".into(), move |_, request| {
                answer(&folder, file.as_deref(), request.uri().path())
            })
            .with_initialization_script(format!("globalThis.openedWith = {name}; globalThis.windowWidth = {}; globalThis.isPlain = {};", size.width, std::env::var_os("WINDOW_PLAIN").is_some()))
            .with_ipc_handler(move |said: Request<String>| match serde_json::from_str(said.body()) {
                Ok(all) => asked.borrow_mut().push(all),
                Err(error) => eprintln!("window: the page said what nobody knows: {error}"),
            })
            // Only the page of the app itself is ever in the window
            .with_navigation_handler(|address| address.starts_with("app://"))
            .with_url("app://page/index.html")
            .build_as_child(&window)?;
        // The window that wry made hears of no keys, and nobody else gives it the keyboard
        if let Some(top) = web.webview().toplevel()
            && let Some(within) = top.window()
        {
            top.register_window(&within);
            let mask = gtk::gdk::EventMask::FOCUS_CHANGE_MASK
                | gtk::gdk::EventMask::KEY_PRESS_MASK
                | gtk::gdk::EventMask::KEY_RELEASE_MASK;
            within.set_events(within.events() | mask);
        }
        let (server, _) = x11rb::connect(None)?;
        let outer = number_of(&window)?;
        // wry has put it on the server's list from another connection
        while gtk::events_pending() {
            gtk::main_iteration_do(false);
        }
        let page = *server
            .query_tree(outer)?
            .reply()?
            .children
            .last()
            .ok_or("there is no page")?;
        // SAFETY: the outer window lives as long as this one
        let about = unsafe {
            Window::default_attributes()
                .with_parent_window(Some(window.window_handle()?.as_raw()))
                .with_inner_size(LogicalSize::new(1, 1))
        };
        let drawing = events.create_window(about)?;
        let made = Made {
            page,
            drawing: number_of(&drawing)?,
            window,
            web,
            server,
        };
        if self.is_below {
            let below = ConfigureWindowAux::new().stack_mode(StackMode::BELOW);
            made.server.configure_window(made.drawing, &below)?;
            made.server.flush()?;
        }
        let hears = ChangeWindowAttributesAux::new().event_mask(EventMask::FOCUS_CHANGE);
        made.server.change_window_attributes(outer, &hears)?;
        made.server.flush()?;
        self.made = Some(made);
        Ok(drawing)
    }
    pub fn tell(&self, told: &Told) {
        let (Some(made), Ok(told)) = (&self.made, serde_json::to_string(told)) else {
            return;
        };
        if let Err(error) = made.web.evaluate_script(&format!("tell({told})")) {
            eprintln!("window: the page does not hear: {error}");
        }
    }
    /// Lets the page do what it has to, and gives what it has said.
    pub fn turn(&self, events: &ActiveEventLoop) -> Vec<Vec<Asked>> {
        while gtk::events_pending() {
            gtk::main_iteration_do(false);
        }
        // The desktop gives the keyboard to the outer window with each click, also when the page has it already
        let mut is_back = false;
        while let Some(Ok(Some(event))) =
            self.made.as_ref().map(|made| made.server.poll_for_event())
        {
            is_back |=
                matches!(event, Event::FocusIn(about) if about.detail != NotifyDetail::POINTER);
        }
        if is_back {
            self.focus();
        }
        events.set_control_flow(ControlFlow::WaitUntil(Instant::now() + TURN));
        self.asked.take()
    }
    pub fn resized(&self, size: PhysicalSize<u32>) {
        if let Some(made) = &self.made
            && let Err(error) = made.web.set_bounds(whole(size))
        {
            eprintln!("window: the page keeps its size: {error}");
        }
        self.shape();
    }
    /// The keys go to the page, also those that are meant for the drawing: it has the fields for letters.
    pub fn focus(&self) {
        let Some(made) = &self.made else {
            return;
        };
        let _ = made.web.focus();
        // A key goes to the window under the pointer while the outer one has the keyboard
        let _ = made
            .server
            .set_input_focus(InputFocus::PARENT, made.page, x11rb::CURRENT_TIME);
        let _ = made.server.flush();
    }
    /// Puts the drawing where the page has room for it. `true` when it has another size.
    pub fn put(&mut self, drawing: &Window, place: Place) -> bool {
        let is_new = place[2..] != self.place[2..];
        self.place = place;
        let [left, top, width, height] = place;
        if let Some(made) = &self.made {
            // Both at once, and before it is cut: winit has a request of its own for each, and keeps the last size sometimes
            let scale = drawing.scale_factor();
            let dots = |at: f64| (at * scale).round() as i32;
            let to = ConfigureWindowAux::new()
                .x(dots(left))
                .y(dots(top))
                .width(dots(width).max(1).unsigned_abs())
                .height(dots(height).max(1).unsigned_abs());
            let _ = made.server.configure_window(made.drawing, &to);
        }
        self.shape();
        is_new
    }
    /// Cuts out of the drawing what lies over it.
    pub fn cut(&mut self, over: Vec<Patch>) {
        self.over = over;
        self.is_cut = false;
    }
    /// Cuts anew what has changed, right after the drawing that belongs to it is on the screen.
    pub fn settle(&mut self) {
        if !self.is_cut {
            self.is_cut = true;
            self.shape();
        }
    }
    fn shape(&self) {
        let Some(made) = &self.made else {
            return;
        };
        if let Err(error) = self.shaped(made) {
            eprintln!("window: it cannot be cut: {error}");
        }
    }
    fn shaped(&self, made: &Made) -> Result<(), Box<dyn Error>> {
        let scale = made.window.scale_factor();
        let [left, top, width, height] = self.place;
        // The upper one is whole, without the place for the lower one
        let (upper, from) = if self.is_below {
            (made.page, (0.0, 0.0))
        } else {
            (made.drawing, (left, top))
        };
        let all = |patches: &[Patch]| -> Vec<Rectangle> {
            let strips = patches.iter().flat_map(|one| strips(*one, from, scale));
            strips.map(rectangle).collect()
        };
        let place = [left, top, width, height, 0.0];
        let set = |how, what: Vec<Rectangle>| {
            let (kind, order) = (shape::SK::BOUNDING, ClipOrdering::UNSORTED);
            made.server
                .shape_rectangles(how, kind, order, upper, 0, 0, &what)
        };
        if self.is_below {
            let size = made.window.inner_size().to_logical::<f64>(scale);
            set(
                shape::SO::SET,
                all(&[[0.0, 0.0, size.width, size.height, 0.0]]),
            )?;
            set(shape::SO::SUBTRACT, all(&[place]))?;
            set(shape::SO::UNION, all(&self.over))?;
        } else {
            set(shape::SO::SET, all(&[place]))?;
            set(shape::SO::SUBTRACT, all(&self.over))?;
        }
        made.server.flush()?;
        Ok(())
    }
    /// Writes the file that the window was begun with, and no other. `false` when that did not work.
    pub fn save(&self, text: &str) -> bool {
        let Some(file) = &self.file else {
            return false;
        };
        // A file that is half written is never left
        let mut beside = file.clone().into_os_string();
        beside.push(".part");
        let written = std::fs::write(&beside, text).and_then(|()| std::fs::rename(&beside, file));
        if let Err(error) = &written {
            eprintln!("window: the file is not written: {error}");
        }
        written.is_ok()
    }
}
fn rectangle(strip: Strip) -> Rectangle {
    // Neither is larger than a window can be
    Rectangle {
        x: strip.left as i16,
        y: strip.top as i16,
        width: strip.width as u16,
        height: strip.height as u16,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_files_of_the_page_are_read() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR"));
        let status = |file, asked| answer(folder, file, asked).status().as_u16();
        assert_eq!(status(None, "/Cargo.toml"), 200);
        assert_eq!(status(None, "/../package.json"), 404);
        assert_eq!(status(None, "//etc/passwd"), 404);
        assert_eq!(status(None, "/_file"), 404);
        assert_eq!(status(Some(&folder.join("Cargo.lock")), "/_file"), 200);
    }
}
