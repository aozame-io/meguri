//! The keys by the names that a browser has for them.
use crate::talk::Held;
use winit::event::KeyEvent;
use winit::keyboard::{Key, KeyCode, ModifiersState, NamedKey, PhysicalKey};
use winit::window::CursorIcon;

pub fn held(keys: ModifiersState) -> Held {
    Held {
        shift: keys.shift_key(),
        ctrl: keys.control_key(),
        meta: keys.super_key(),
        alt: keys.alt_key(),
    }
}
/// `key` and `code` as in a browser.
pub fn names(event: &KeyEvent) -> Option<(String, String)> {
    let key = match &event.logical_key {
        Key::Character(letters) => letters.to_string(),
        Key::Named(NamedKey::Space) => " ".into(),
        Key::Named(NamedKey::Super) => "Meta".into(),
        // The other names are those of a browser
        Key::Named(name) => format!("{name:?}"),
        Key::Dead(_) => "Dead".into(),
        Key::Unidentified(_) => return None,
    };
    let code = match event.physical_key {
        PhysicalKey::Code(KeyCode::SuperLeft) => "MetaLeft".into(),
        PhysicalKey::Code(KeyCode::SuperRight) => "MetaRight".into(),
        PhysicalKey::Code(code) => format!("{code:?}"),
        PhysicalKey::Unidentified(_) => String::new(),
    };
    Some((key, code))
}
/// The pointer by its name in CSS.
pub fn pointer(name: &str) -> CursorIcon {
    name.parse().unwrap_or(CursorIcon::Default)
}
