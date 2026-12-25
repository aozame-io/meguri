//! On a Mac: a view beside the one of the web, cut with a mask. It takes the pointer where it is not cut, and never the keyboard.
use super::{Hear, Laid, News};
use crate::hand::Moved;
use crate::layers::{Patch, Place, Strip, around, strips};
use crate::talk::Held;
use objc2::rc::Retained;
use objc2::runtime::AnyObject;
use objc2::{AnyThread, DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send};
use objc2_app_kit::{
    NSAutoresizingMaskOptions, NSCursor, NSEvent, NSEventModifierFlags, NSTrackingArea,
    NSTrackingAreaOptions, NSView, NSWindow,
};
use objc2_core_foundation::{CGPoint, CGRect, CGSize};
use objc2_core_graphics::CGMutablePath;
use objc2_foundation::NSRect;
use objc2_quartz_core::{CAShapeLayer, CATransaction};
use raw_window_handle::{
    AppKitDisplayHandle, AppKitWindowHandle, HasWindowHandle, RawDisplayHandle, RawWindowHandle,
};
use std::cell::{Cell, OnceCell, RefCell};
use std::error::Error;
use std::ptr::NonNull;
use vello_common::kurbo::Point;

/// The window that has the web view in it.
pub type Within = dyn HasWindowHandle;

/// How far one step of a wheel goes. A pad tells how far the fingers went.
const STEP: f64 = 50.0;

#[derive(Default)]
struct Own {
    hear: OnceCell<Hear>,
    /// Where it is cut, from its own corner.
    holes: RefCell<Vec<CGRect>>,
    cursor: Cell<Option<Retained<NSCursor>>>,
}
define_class!(
    // SAFETY: an NSView asks nothing of those that are made from it, and `Drop` is not used
    #[unsafe(super(NSView))]
    #[thread_kind = MainThreadOnly]
    #[name = "DrawingLayerView"]
    #[ivars = Own]
    struct View;

    impl View {
        /// From the upper corner, as in the page.
        #[unsafe(method(isFlipped))]
        fn is_flipped(&self) -> bool {
            true
        }
        #[unsafe(method(acceptsFirstMouse:))]
        fn accepts_first_mouse(&self, _event: Option<&NSEvent>) -> bool {
            true
        }
        #[unsafe(method_id(hitTest:))]
        fn hit_test(&self, at: CGPoint) -> Option<Retained<NSView>> {
            // SAFETY: a view may ask the one it is made from
            let found: Option<Retained<NSView>> = unsafe { msg_send![super(self), hitTest: at] };
            // SAFETY: the view it lies in is there while it is asked
            let outer = unsafe { self.superview() };
            let own = self.convertPoint_fromView(at, outer.as_deref());
            let is_cut = self.ivars().holes.borrow().iter().any(|hole| {
                let (x, y) = (own.x - hole.origin.x, own.y - hole.origin.y);
                x >= 0.0 && y >= 0.0 && x < hole.size.width && y < hole.size.height
            });
            found.filter(|_| !is_cut)
        }
        #[unsafe(method(mouseMoved:))]
        fn mouse_moved(&self, event: &NSEvent) {
            self.to(event);
        }
        #[unsafe(method(mouseDragged:))]
        fn mouse_dragged(&self, event: &NSEvent) {
            self.to(event);
        }
        #[unsafe(method(rightMouseDragged:))]
        fn right_mouse_dragged(&self, event: &NSEvent) {
            self.to(event);
        }
        #[unsafe(method(otherMouseDragged:))]
        fn other_mouse_dragged(&self, event: &NSEvent) {
            self.to(event);
        }
        #[unsafe(method(mouseExited:))]
        fn mouse_exited(&self, _event: &NSEvent) {
            self.hear(Moved::Left);
        }
        #[unsafe(method(mouseDown:))]
        fn mouse_down(&self, event: &NSEvent) {
            self.hear(Moved::Down(self.at(event), left(event), held(event)));
        }
        #[unsafe(method(mouseUp:))]
        fn mouse_up(&self, event: &NSEvent) {
            self.hear(Moved::Up(self.at(event), left(event), held(event)));
        }
        #[unsafe(method(rightMouseDown:))]
        fn right_mouse_down(&self, event: &NSEvent) {
            self.hear(Moved::Down(self.at(event), 2, held(event)));
        }
        #[unsafe(method(rightMouseUp:))]
        fn right_mouse_up(&self, event: &NSEvent) {
            self.hear(Moved::Up(self.at(event), 2, held(event)));
        }
        #[unsafe(method(otherMouseDown:))]
        fn other_mouse_down(&self, event: &NSEvent) {
            self.hear(Moved::Down(self.at(event), 1, held(event)));
        }
        #[unsafe(method(otherMouseUp:))]
        fn other_mouse_up(&self, event: &NSEvent) {
            self.hear(Moved::Up(self.at(event), 1, held(event)));
        }
        #[unsafe(method(scrollWheel:))]
        fn scroll_wheel(&self, event: &NSEvent) {
            let step = if event.hasPreciseScrollingDeltas() {
                1.0
            } else {
                STEP
            };
            let (dx, dy) = (-event.scrollingDeltaX() * step, -event.scrollingDeltaY() * step);
            self.hear(Moved::Wheel(self.at(event), dx, dy, held(event)));
        }
        /// Two fingers that go apart: a browser tells of it as of a wheel with Control.
        #[unsafe(method(magnifyWithEvent:))]
        fn magnify(&self, event: &NSEvent) {
            let held = Held {
                ctrl: true,
                ..held(event)
            };
            self.hear(Moved::Wheel(self.at(event), 0.0, -event.magnification() * 100.0, held));
        }
        /// It is on a screen with more or fewer dots now.
        #[unsafe(method(viewDidChangeBackingProperties))]
        fn backing_changed(&self) {
            // SAFETY: a view may ask the one it is made from
            let () = unsafe { msg_send![super(self), viewDidChangeBackingProperties] };
            if let Some(hear) = self.ivars().hear.get() {
                hear(News::Shown);
            }
        }
    }
);
impl View {
    fn new(main: MainThreadMarker) -> Retained<Self> {
        let own = Self::alloc(main).set_ivars(Own::default());
        let place = NSRect::new(CGPoint::new(0.0, 0.0), CGSize::new(1.0, 1.0));
        // SAFETY: this is how an NSView begins
        unsafe { msg_send![super(own), initWithFrame: place] }
    }
    fn at(&self, event: &NSEvent) -> Point {
        let own = self.convertPoint_fromView(event.locationInWindow(), None);
        Point::new(own.x, own.y)
    }
    fn hear(&self, moved: Moved) {
        if let Some(hear) = self.ivars().hear.get() {
            hear(News::Moved(moved));
        }
    }
    fn to(&self, event: &NSEvent) {
        self.hear(Moved::To(self.at(event), held(event)));
        let cursor = self.ivars().cursor.take();
        if let Some(cursor) = &cursor {
            cursor.set();
        }
        self.ivars().cursor.set(cursor);
    }
}
fn held(event: &NSEvent) -> Held {
    let has = |flag| event.modifierFlags().contains(flag);
    Held {
        shift: has(NSEventModifierFlags::Shift),
        ctrl: has(NSEventModifierFlags::Control),
        meta: has(NSEventModifierFlags::Command),
        alt: has(NSEventModifierFlags::Option),
    }
}
/// A press with Control is one of the right button on a Mac.
fn left(event: &NSEvent) -> u8 {
    if held(event).ctrl { 2 } else { 0 }
}

pub struct Board {
    window: Retained<NSWindow>,
    view: Retained<View>,
    laid: RefCell<Laid>,
}

impl Board {
    pub fn new(within: &Within) -> Result<Self, Box<dyn Error>> {
        let RawWindowHandle::AppKit(outer) = within.window_handle()?.as_raw() else {
            return Err("this is no window of a Mac".into());
        };
        let main = MainThreadMarker::new().ok_or("windows are made on the first thread")?;
        // SAFETY: the window has given the view that is in it, and is there while it is asked
        let outer: &NSView = unsafe { outer.ns_view.cast().as_ref() };
        let window = outer.window().ok_or("the view is in no window")?;
        let view = View::new(main);
        view.setWantsLayer(true);
        // Before the first place there is nothing to see
        view.setHidden(true);
        let hears = NSTrackingAreaOptions::MouseMoved
            | NSTrackingAreaOptions::MouseEnteredAndExited
            | NSTrackingAreaOptions::ActiveInKeyWindow
            | NSTrackingAreaOptions::InVisibleRect;
        let owner: &AnyObject = view.as_ref();
        // SAFETY: the view is what is told, and it has the methods for it
        let area = unsafe {
            NSTrackingArea::initWithRect_options_owner_userInfo(
                NSTrackingArea::alloc(),
                view.bounds(),
                hears,
                Some(owner),
                None,
            )
        };
        view.addTrackingArea(&area);
        let board = Self {
            window,
            view,
            laid: RefCell::default(),
        };
        board.raise();
        Ok(board)
    }
    pub fn hear(&self, hear: Hear) {
        // Only the first one is heard, and there is no second
        let _ = self.view.ivars().hear.set(hear);
    }
    #[expect(clippy::unnecessary_wraps, reason = "elsewhere it can fail")]
    pub fn handles(&self) -> Result<(Option<RawDisplayHandle>, RawWindowHandle), Box<dyn Error>> {
        let view = NonNull::from(&*self.view).cast();
        Ok((
            Some(AppKitDisplayHandle::new().into()),
            AppKitWindowHandle::new(view).into(),
        ))
    }
    pub fn scale(&self) -> f64 {
        self.window.backingScaleFactor()
    }
    /// Over the web view, which may have come after it, and with another view around it.
    pub fn raise(&self) {
        if let Some(all) = self.window.contentView() {
            all.addSubview(&self.view);
        }
        // Where the window counts from below, it stays as far from the top when the height changes
        self.view.setAutoresizingMask(if self.is_flipped() {
            NSAutoresizingMaskOptions::ViewMaxYMargin
        } else {
            NSAutoresizingMaskOptions::ViewMinYMargin
        });
    }
    fn is_flipped(&self) -> bool {
        self.window.contentView().is_some_and(|all| all.isFlipped())
    }
    pub fn put(&self, place: Place) {
        let mut laid = self.laid.borrow_mut();
        laid.place = place;
        laid.is_cut = false;
        let [left, top, width, height] = place;
        let all = self
            .window
            .contentView()
            .map(|all| all.bounds().size.height);
        let top = match all {
            Some(all) if !self.is_flipped() => all - top - height,
            _ => top,
        };
        self.view.setFrame(NSRect::new(
            CGPoint::new(left, top),
            CGSize::new(width.max(1.0), height.max(1.0)),
        ));
        self.view.setHidden(false);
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
        let scale = self.scale();
        let holes: Vec<_> = laid
            .over
            .iter()
            .flat_map(|patch| strips(*patch, (left, top), scale))
            .collect();
        let at = |dots: i32| f64::from(dots) / scale;
        let rect = |strip: &Strip| {
            CGRect::new(
                CGPoint::new(at(strip.left), at(strip.top)),
                CGSize::new(at(strip.width), at(strip.height)),
            )
        };
        let path = CGMutablePath::new();
        let dots = |size: f64| (size * scale).round() as i32;
        for part in around(&holes, dots(width), dots(height)) {
            // SAFETY: nothing is moved or turned
            unsafe { CGMutablePath::add_rect(Some(&path), std::ptr::null(), rect(&part)) };
        }
        let holes = holes.iter().map(rect).collect();
        *self.view.ivars().holes.borrow_mut() = holes;
        if let Some(layer) = self.view.layer() {
            let mask = CAShapeLayer::new();
            mask.setPath(Some(&path));
            CATransaction::begin();
            // Without it a hole would open slowly
            CATransaction::setDisableActions(true);
            // SAFETY: the mask lies in no other layer
            unsafe { layer.setMask(Some(&mask)) };
            CATransaction::commit();
        }
    }
    /// `cursor`: its name in CSS.
    pub fn point(&self, cursor: &str) {
        let mut laid = self.laid.borrow_mut();
        if laid.cursor == cursor {
            return;
        }
        cursor.clone_into(&mut laid.cursor);
        #[expect(
            deprecated,
            reason = "what is in their place is not on every Mac that is in use"
        )]
        let shown = match cursor {
            "crosshair" => NSCursor::crosshairCursor(),
            "copy" => NSCursor::dragCopyCursor(),
            "pointer" => NSCursor::pointingHandCursor(),
            "grab" | "move" | "all-scroll" => NSCursor::openHandCursor(),
            "grabbing" => NSCursor::closedHandCursor(),
            "text" => NSCursor::IBeamCursor(),
            "not-allowed" => NSCursor::operationNotAllowedCursor(),
            "ew-resize" | "e-resize" | "w-resize" | "col-resize" => {
                NSCursor::resizeLeftRightCursor()
            }
            "ns-resize" | "n-resize" | "s-resize" | "row-resize" => NSCursor::resizeUpDownCursor(),
            // There is none for a corner
            name if name.ends_with("-resize") => NSCursor::crosshairCursor(),
            _ => NSCursor::arrowCursor(),
        };
        // It is seen when the pointer moves next
        self.view.ivars().cursor.set(Some(shown));
    }
}
impl Drop for Board {
    fn drop(&mut self) {
        self.view.removeFromSuperview();
    }
}
