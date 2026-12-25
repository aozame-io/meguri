//! What the window and the program say to each other. The other side of it is `src/talk.ts`.
use crate::sheet::Rule;
use serde::de::{Error, IgnoredAny, SeqAccess, Visitor};
use serde::{Deserialize, Deserializer, Serialize};
use std::fmt;

/// The keys that are held.
#[derive(Clone, Copy, Default, PartialEq, Debug, Serialize, Deserialize)]
#[expect(clippy::struct_excessive_bools, reason = "each is a key of its own")]
pub struct Held {
    pub shift: bool,
    pub ctrl: bool,
    pub meta: bool,
    pub alt: bool,
}
/// Where the pointer is, and the number of the element that is there.
#[derive(Clone, Copy, PartialEq, Debug, Serialize)]
pub struct Spot {
    pub x: f64,
    pub y: f64,
    pub on: u32,
    #[serde(flatten)]
    pub held: Held,
}
#[derive(Clone, Copy, PartialEq, Debug, Serialize)]
pub struct Press {
    #[serde(flatten)]
    pub spot: Spot,
    pub button: u8,
    pub clicks: u8,
}

/// What the program is told.
#[derive(Clone, PartialEq, Debug, Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum Told {
    Size {
        width: f64,
        height: f64,
    },
    Down(Press),
    Move(Press),
    Up(Press),
    Wheel {
        #[serde(flatten)]
        spot: Spot,
        dx: f64,
        dy: f64,
    },
    Key {
        key: String,
        code: String,
        #[serde(flatten)]
        held: Held,
    },
    KeyUp {
        key: String,
        code: String,
        #[serde(flatten)]
        held: Held,
    },
    Blur,
    Leave,
    Close,
    Open {
        path: String,
    },
    Chosen {
        path: Option<String>,
    },
    Answer {
        yes: bool,
    },
    Paste {
        text: String,
    },
    /// Whether the file was written.
    Saved {
        yes: bool,
    },
}

/// What the window is asked to do.
#[derive(Clone, PartialEq, Debug)]
pub enum Asked {
    Make(u32, String),
    Write(u32, String),
    Set(u32, String, Option<String>),
    /// The element, the one it is put into, and the one it is put before; `0` for the end.
    Put(u32, u32, u32),
    Drop(u32),
    /// The element that fills the window.
    Root(u32),
    Rules(Vec<Rule>),
    Title(String),
    Choose {
        saves: bool,
        name: String,
        kinds: Vec<FileKind>,
    },
    Ask(Question),
    Warn {
        title: String,
        text: String,
    },
    Copy(String),
    Paste,
    Visit(String),
    /// Where the drawing is on the page: left, top, width and height.
    Place([f64; 4]),
    /// What of the page lies over the drawing: left, top, width, height and how round the corners are.
    Over(Vec<[f64; 5]>),
    /// How dark it is behind a dialog of the page, from 0 to 1.
    Veil(f32),
    /// The page had the pointer where the drawing is: its place there, and how far the wheel went.
    Pointer(String, u8, [f64; 4], Held),
    /// The text for the file that the window was begun with.
    Save(String),
    /// What was told last has been dealt with.
    Done,
    Quit,
}
#[derive(Clone, PartialEq, Debug, Deserialize)]
pub struct FileKind {
    pub name: String,
    pub extensions: Vec<String>,
}
#[derive(Clone, PartialEq, Debug, Deserialize)]
pub struct Question {
    pub title: String,
    pub text: String,
    pub yes: String,
    pub no: String,
}

impl<'de> Deserialize<'de> for Asked {
    fn deserialize<D: Deserializer<'de>>(from: D) -> Result<Self, D::Error> {
        from.deserialize_seq(OneAsked)
    }
}
/// A list that begins with the name of what is asked.
struct OneAsked;

impl<'de> Visitor<'de> for OneAsked {
    type Value = Asked;

    fn expecting(&self, to: &mut fmt::Formatter<'_>) -> fmt::Result {
        to.write_str("a list that begins with a name")
    }
    fn visit_seq<A: SeqAccess<'de>>(self, mut list: A) -> Result<Asked, A::Error> {
        fn next<'de, T: Deserialize<'de>, A: SeqAccess<'de>>(list: &mut A) -> Result<T, A::Error> {
            list.next_element()?
                .ok_or_else(|| A::Error::custom("the list is too short"))
        }
        let name: &str = next(&mut list)?;
        let asked = match name {
            "make" => Asked::Make(next(&mut list)?, next(&mut list)?),
            "write" => Asked::Write(next(&mut list)?, next(&mut list)?),
            "set" => Asked::Set(next(&mut list)?, next(&mut list)?, next(&mut list)?),
            "put" => Asked::Put(next(&mut list)?, next(&mut list)?, next(&mut list)?),
            "drop" => Asked::Drop(next(&mut list)?),
            "root" => Asked::Root(next(&mut list)?),
            "rules" => Asked::Rules(next(&mut list)?),
            "title" => Asked::Title(next(&mut list)?),
            "choose" => Asked::Choose {
                saves: next::<String, A>(&mut list)? == "save",
                name: next(&mut list)?,
                kinds: next(&mut list)?,
            },
            "ask" => Asked::Ask(next(&mut list)?),
            "warn" => Asked::Warn {
                title: next(&mut list)?,
                text: next(&mut list)?,
            },
            "copy" => Asked::Copy(next(&mut list)?),
            "paste" => Asked::Paste,
            "visit" => Asked::Visit(next(&mut list)?),
            "place" => Asked::Place(next(&mut list)?),
            "over" => Asked::Over(next(&mut list)?),
            "veil" => Asked::Veil(next(&mut list)?),
            "pointer" => Asked::Pointer(
                next(&mut list)?,
                next(&mut list)?,
                next(&mut list)?,
                next(&mut list)?,
            ),
            "save" => Asked::Save(next(&mut list)?),
            "done" => Asked::Done,
            "quit" => Asked::Quit,
            other => return Err(A::Error::custom(format!("nobody knows \"{other}\""))),
        };
        while list.next_element::<IgnoredAny>()?.is_some() {}
        Ok(asked)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_words_of_the_program_are_read() {
        let line =
            r#"[["make",1,"g"],["set",1,"a","\"b\""],["set",1,"a",null],["put",1,2,0],["quit"]]"#;
        let read: Vec<Asked> = serde_json::from_str(line).unwrap();
        assert_eq!(
            read,
            [
                Asked::Make(1, "g".into()),
                Asked::Set(1, "a".into(), Some("\"b\"".into())),
                Asked::Set(1, "a".into(), None),
                Asked::Put(1, 2, 0),
                Asked::Quit,
            ]
        );
        assert!(serde_json::from_str::<Vec<Asked>>(r#"[["dance"]]"#).is_err());
    }

    #[test]
    fn what_is_told_is_flat() {
        let spot = Spot {
            x: 1.0,
            y: 2.5,
            on: 7,
            held: Held {
                shift: true,
                ..Held::default()
            },
        };
        let told = Told::Down(Press {
            spot,
            button: 0,
            clicks: 1,
        });
        assert_eq!(
            serde_json::to_string(&told).unwrap(),
            r#"{"type":"down","x":1.0,"y":2.5,"on":7,"shift":true,"ctrl":false,"meta":false,"alt":false,"button":0,"clicks":1}"#
        );
    }
}
