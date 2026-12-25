//! On Windows: a child window beside the one of the web view, cut with a region. It takes the pointer and never the keyboard.
use super::{Hear, Laid, News};
use crate::hand::Moved;
use crate::layers::{Patch, Place, strips};
use crate::talk::Held;
use raw_window_handle::{HasWindowHandle, RawDisplayHandle, RawWindowHandle};
use raw_window_handle::{Win32WindowHandle, WindowsDisplayHandle};
use std::cell::{Cell, RefCell};
use std::error::Error;
use std::num::NonZeroIsize;
use vello_common::kurbo::Point;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    CombineRgn, CreateRectRgn, DeleteObject, HRGN, RGN_DIFF, RGN_OR, ScreenToClient, SetWindowRgn,
    ValidateRect,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::SystemServices::{MK_CONTROL, MK_SHIFT};
use windows::Win32::UI::Controls::WM_MOUSELEAVE;
use windows::Win32::UI::HiDpi::GetDpiForWindow;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetKeyState, ReleaseCapture, SetCapture, TME_LEAVE, TRACKMOUSEEVENT, TrackMouseEvent, VK_LWIN,
    VK_MENU, VK_RWIN,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CREATESTRUCTW, CreateWindowExW, DefWindowProcW, DestroyWindow, GWLP_USERDATA,
    GetWindowLongPtrW, HTCLIENT, HWND_TOP, IDC_ARROW, IDC_CROSS, IDC_HAND, IDC_IBEAM, IDC_NO,
    IDC_SIZEALL, IDC_SIZENESW, IDC_SIZENS, IDC_SIZENWSE, IDC_SIZEWE, LoadCursorW, RegisterClassW,
    SW_SHOWNA, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SetCursor, SetWindowLongPtrW, SetWindowPos,
    ShowWindow, WINDOW_EX_STYLE, WM_DPICHANGED_AFTERPARENT, WM_ERASEBKGND, WM_LBUTTONDOWN,
    WM_LBUTTONUP, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEHWHEEL, WM_MOUSEMOVE, WM_MOUSEWHEEL,
    WM_NCCREATE, WM_PAINT, WM_RBUTTONDOWN, WM_RBUTTONUP, WM_SETCURSOR, WNDCLASSW, WS_CHILD,
    WS_CLIPSIBLINGS,
};
use windows::core::{PCWSTR, w};

/// The window that has the web view in it.
pub type Within = dyn HasWindowHandle;

const KIND: PCWSTR = w!("DrawingLayer");
/// How far one step of a wheel goes, as in the web view.
const STEP: f64 = 100.0;
/// One step, as Windows counts it.
const NOTCH: f64 = 120.0;

/// What the window itself knows. It stays where it is while the window is there.
#[derive(Default)]
struct Own {
    hear: RefCell<Option<Hear>>,
    cursor: Cell<Option<PCWSTR>>,
    /// Whether the system was asked to tell when the pointer leaves.
    is_watched: Cell<bool>,
}
pub struct Board {
    window: HWND,
    own: Box<Own>,
    laid: RefCell<Laid>,
}

fn scale_of(window: HWND) -> f64 {
    // SAFETY: a window that is gone has no dots, and is not asked
    f64::from(unsafe { GetDpiForWindow(window) }.max(96)) / 96.0
}
fn held(keys: WPARAM) -> Held {
    let has = |key: u32| keys.0 & key as usize != 0;
    // SAFETY: it only looks at the keyboard
    let is_down = |key| unsafe { GetKeyState(key) } < 0;
    Held {
        shift: has(MK_SHIFT.0),
        ctrl: has(MK_CONTROL.0),
        meta: is_down(VK_LWIN.0.into()) || is_down(VK_RWIN.0.into()),
        alt: is_down(VK_MENU.0.into()),
    }
}
/// The lower and the upper half of a number, each with a sign.
fn halves(number: isize) -> (i32, i32) {
    let half = |by: isize| i32::from((number >> by) as i16);
    (half(0), half(16))
}

/// Nothing when it is for the system.
fn told(window: HWND, own: &Own, message: u32, keys: WPARAM, about: LPARAM) -> Option<LRESULT> {
    let hear = |news| {
        // It may be told while it hears already: then the news is of its own making
        if let Ok(hear) = own.hear.try_borrow()
            && let Some(hear) = hear.as_ref()
        {
            hear(news);
        }
    };
    let scale = scale_of(window);
    let at = |x: i32, y: i32| Point::new(f64::from(x) / scale, f64::from(y) / scale);
    let here = || {
        let (x, y) = halves(about.0);
        at(x, y)
    };
    let held = || held(keys);
    match message {
        WM_MOUSEMOVE => {
            if !own.is_watched.replace(true) {
                let mut watch = TRACKMOUSEEVENT {
                    cbSize: size_of::<TRACKMOUSEEVENT>() as u32,
                    dwFlags: TME_LEAVE,
                    hwndTrack: window,
                    dwHoverTime: 0,
                };
                // SAFETY: the window is there, and the size is that of the type
                let _ = unsafe { TrackMouseEvent(&raw mut watch) };
            }
            hear(News::Moved(Moved::To(here(), held())));
        }
        WM_MOUSELEAVE => {
            own.is_watched.set(false);
            hear(News::Moved(Moved::Left));
        }
        WM_LBUTTONDOWN | WM_MBUTTONDOWN | WM_RBUTTONDOWN => {
            // SAFETY: the window is there. It hears of the pointer until the button is up, wherever it is
            unsafe { SetCapture(window) };
            let button = match message {
                WM_LBUTTONDOWN => 0,
                WM_MBUTTONDOWN => 1,
                _ => 2,
            };
            hear(News::Moved(Moved::Down(here(), button, held())));
        }
        WM_LBUTTONUP | WM_MBUTTONUP | WM_RBUTTONUP => {
            // SAFETY: it gives back what was taken when the button went down
            let _ = unsafe { ReleaseCapture() };
            let button = match message {
                WM_LBUTTONUP => 0,
                WM_MBUTTONUP => 1,
                _ => 2,
            };
            hear(News::Moved(Moved::Up(here(), button, held())));
        }
        WM_MOUSEWHEEL | WM_MOUSEHWHEEL => {
            // The place is that on the screen here, and the way is in the upper half of the keys
            let (x, y) = halves(about.0);
            let mut place = POINT { x, y };
            // SAFETY: the window and the point are there
            let _ = unsafe { ScreenToClient(window, &raw mut place) };
            let by = f64::from(halves(keys.0.cast_signed()).1) / NOTCH * STEP;
            let (dx, dy) = if message == WM_MOUSEWHEEL {
                (0.0, -by)
            } else {
                (by, 0.0)
            };
            hear(News::Moved(Moved::Wheel(
                at(place.x, place.y),
                dx,
                dy,
                held(),
            )));
        }
        WM_SETCURSOR if halves(about.0).0.unsigned_abs() == HTCLIENT => {
            let name = own.cursor.get().unwrap_or(IDC_ARROW);
            // SAFETY: the cursors of the system are always there
            unsafe { SetCursor(LoadCursorW(None, name).ok()) };
            return Some(LRESULT(1));
        }
        // All of it is painted by the card
        WM_ERASEBKGND => return Some(LRESULT(1)),
        WM_PAINT => {
            // SAFETY: the window is there
            let _ = unsafe { ValidateRect(Some(window), None) };
            hear(News::Shown);
        }
        WM_DPICHANGED_AFTERPARENT => hear(News::Shown),
        _ => return None,
    }
    Some(LRESULT(0))
}
/// # Safety
///
/// Only the system calls it, for a window that `Board::new` has made.
unsafe extern "system" fn hears(
    window: HWND,
    message: u32,
    keys: WPARAM,
    about: LPARAM,
) -> LRESULT {
    if message == WM_NCCREATE {
        // SAFETY: with this message comes what `CreateWindowExW` was given
        let given = unsafe { (*(about.0 as *const CREATESTRUCTW)).lpCreateParams };
        // SAFETY: the window is there
        unsafe { SetWindowLongPtrW(window, GWLP_USERDATA, given as isize) };
    }
    // SAFETY: it is nothing, or what was put there above. That is there as long as the window
    let own = unsafe { (GetWindowLongPtrW(window, GWLP_USERDATA) as *const Own).as_ref() };
    own.and_then(|own| told(window, own, message, keys, about))
        // SAFETY: what is not dealt with goes on as it came
        .unwrap_or_else(|| unsafe { DefWindowProcW(window, message, keys, about) })
}

impl Board {
    pub fn new(within: &Within) -> Result<Self, Box<dyn Error>> {
        let RawWindowHandle::Win32(outer) = within.window_handle()?.as_raw() else {
            return Err("this is no window of Windows".into());
        };
        let own = Box::<Own>::default();
        // SAFETY: the kind has a procedure of the right form, and what it is given lives as long as the window (`Drop`)
        let window = unsafe {
            let program = GetModuleHandleW(None)?.into();
            let kind = WNDCLASSW {
                lpfnWndProc: Some(hears),
                hInstance: program,
                lpszClassName: KIND,
                ..Default::default()
            };
            // The second window finds it there already
            RegisterClassW(&raw const kind);
            CreateWindowExW(
                WINDOW_EX_STYLE::default(),
                KIND,
                None,
                WS_CHILD | WS_CLIPSIBLINGS,
                0,
                0,
                1,
                1,
                Some(HWND(outer.hwnd.get() as *mut _)),
                None,
                Some(program),
                Some((&raw const *own).cast()),
            )?
        };
        Ok(Self {
            window,
            own,
            laid: RefCell::default(),
        })
    }
    pub fn hear(&self, hear: Hear) {
        *self.own.hear.borrow_mut() = Some(hear);
    }
    pub fn handles(&self) -> Result<(Option<RawDisplayHandle>, RawWindowHandle), Box<dyn Error>> {
        let number = NonZeroIsize::new(self.window.0 as isize).ok_or("there is no window")?;
        Ok((
            Some(WindowsDisplayHandle::new().into()),
            Win32WindowHandle::new(number).into(),
        ))
    }
    pub fn scale(&self) -> f64 {
        scale_of(self.window)
    }
    /// `place`: nothing where only the order is changed.
    fn move_to(&self, place: Option<[i32; 4]>) {
        let [left, top, width, height] = place.unwrap_or_default();
        let how = match place {
            Some(_) => SWP_NOACTIVATE,
            None => SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE,
        };
        // SAFETY: the window is there as long as this is
        let moved = unsafe {
            SetWindowPos(
                self.window,
                Some(HWND_TOP),
                left,
                top,
                width.max(1),
                height.max(1),
                how,
            )
        };
        if let Err(error) = moved {
            eprintln!("layer: the drawing keeps its place: {error}");
        }
    }
    pub fn raise(&self) {
        self.move_to(None);
    }
    pub fn put(&self, place: Place) {
        let mut laid = self.laid.borrow_mut();
        laid.place = place;
        laid.is_cut = false;
        let scale = self.scale();
        self.move_to(Some(place.map(|at| (at * scale).round() as i32)));
        if !std::mem::replace(&mut laid.is_shown, true) {
            // SAFETY: the window is there as long as this is
            let _ = unsafe { ShowWindow(self.window, SW_SHOWNA) };
        }
    }
    pub fn cut(&self, over: Vec<Patch>) {
        let mut laid = self.laid.borrow_mut();
        laid.over = over;
        laid.is_cut = false;
    }
    /// Cuts anew what has changed, right after the drawing that belongs to it is on the screen.
    pub fn settle(&self) {
        let mut laid = self.laid.borrow_mut();
        if std::mem::replace(&mut laid.is_cut, true) {
            return;
        }
        let [left, top, width, height] = laid.place;
        let region = |patch: Patch| {
            // SAFETY: it asks for nothing but numbers
            let all = unsafe { CreateRectRgn(0, 0, 0, 0) };
            for strip in strips(patch, (left, top), self.scale()) {
                let (right, bottom) = (strip.left + strip.width, strip.top + strip.height);
                // SAFETY: both regions are there, and the second one is given back at once
                unsafe {
                    let one = CreateRectRgn(strip.left, strip.top, right, bottom);
                    CombineRgn(Some(all), Some(all), Some(one), RGN_OR);
                    drop_region(one);
                }
            }
            all
        };
        let whole = region([left, top, width, height, 0.0]);
        for patch in &laid.over {
            let hole = region(*patch);
            // SAFETY: both regions are there, and the hole is given back at once. The window takes the other one for its own
            unsafe {
                CombineRgn(Some(whole), Some(whole), Some(hole), RGN_DIFF);
                drop_region(hole);
            }
        }
        // SAFETY: as above
        unsafe { SetWindowRgn(self.window, Some(whole), true) };
    }
    /// `cursor`: its name in CSS.
    pub fn point(&self, cursor: &str) {
        let mut laid = self.laid.borrow_mut();
        if laid.cursor == cursor {
            return;
        }
        cursor.clone_into(&mut laid.cursor);
        let name = match cursor {
            "crosshair" | "copy" => IDC_CROSS,
            "pointer" | "grab" => IDC_HAND,
            "text" => IDC_IBEAM,
            "move" | "grabbing" | "all-scroll" => IDC_SIZEALL,
            "not-allowed" => IDC_NO,
            "ew-resize" | "e-resize" | "w-resize" | "col-resize" => IDC_SIZEWE,
            "ns-resize" | "n-resize" | "s-resize" | "row-resize" => IDC_SIZENS,
            "nwse-resize" | "nw-resize" | "se-resize" => IDC_SIZENWSE,
            "nesw-resize" | "ne-resize" | "sw-resize" => IDC_SIZENESW,
            _ => IDC_ARROW,
        };
        // It is seen when the pointer moves next
        self.own.cursor.set(Some(name));
    }
}
/// # Safety
///
/// Nobody may use the region afterwards.
unsafe fn drop_region(region: HRGN) {
    // SAFETY: the caller says so
    let _ = unsafe { DeleteObject(region.into()) };
}
impl Drop for Board {
    fn drop(&mut self) {
        // SAFETY: the window is there, and hears nothing afterwards
        let _ = unsafe { DestroyWindow(self.window) };
    }
}
