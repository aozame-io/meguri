//! The board that is drawn on: a part of the window over the web view, with a surface of its own for the graphics card. Each system has
//! its own way to make one, to cut it, and to tell of the hand over it.
use crate::hand::Moved;
use crate::layers::{Patch, Place};

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod mac;
#[cfg(target_os = "windows")]
mod windows;

#[cfg(target_os = "linux")]
pub use linux::{Board, Within};
#[cfg(target_os = "macos")]
pub use mac::{Board, Within};
#[cfg(target_os = "windows")]
pub use windows::{Board, Within};

#[derive(Clone, Copy, Debug)]
pub enum News {
    Moved(Moved),
    /// The system has nothing to show there, or shows it larger or smaller.
    Shown,
}
type Hear = Box<dyn Fn(News)>;

/// What the page has said of the board.
#[derive(Default)]
struct Laid {
    place: Place,
    over: Vec<Patch>,
    /// Whether it is cut as `over` says.
    is_cut: bool,
    /// Before the first place there is nothing to see.
    #[cfg_attr(
        target_os = "macos",
        expect(dead_code, reason = "a view is shown as often as you like")
    )]
    is_shown: bool,
    cursor: String,
}
