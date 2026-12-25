//! The elements of the program, as they are on the other side (`src/page/`), and what was made of each of them for painting.
//! Only what has changed is made again.
use crate::fonts::Fonts;
use crate::look::Look;
use crate::made::{Made, Maker};
use crate::sheet::Sheet;
use crate::talk::Asked;
use std::collections::HashMap;

/// The number of an element; `0` is none.
pub type Id = u32;

#[derive(Default)]
pub struct Element {
    pub tag: String,
    /// Of a piece of text, which has no tag.
    pub text: String,
    attributes: Vec<(String, String)>,
    pub parent: Id,
    pub children: Vec<Id>,
    pub made: Option<Made>,
}
impl Element {
    pub fn get(&self, name: &str) -> Option<&str> {
        let found = self.attributes.iter().find(|(own, _)| own == name)?;
        Some(&found.1)
    }
    pub fn attributes(&self) -> impl Iterator<Item = (&str, &str)> + Clone {
        self.attributes
            .iter()
            .map(|(name, value)| (name.as_str(), value.as_str()))
    }
    fn set(&mut self, name: String, value: Option<String>) {
        let at = self.attributes.iter().position(|(own, _)| *own == name);
        match (at, value) {
            (Some(at), Some(value)) => self.attributes[at].1 = value,
            (Some(at), None) => drop(self.attributes.remove(at)),
            (None, Some(value)) => self.attributes.push((name, value)),
            (None, None) => {}
        }
    }
}

/// These say nothing of what lies in the element, which stays as it was made.
fn is_only_own(name: &str) -> bool {
    matches!(name, "transform" | "clip-path" | "opacity" | "d" | "id")
}

#[derive(Default)]
pub struct Tree {
    elements: Vec<Option<Box<Element>>>,
    /// The elements by the names that others use them by. Several may have the same one, and are the same then.
    named: HashMap<String, Vec<Id>>,
    /// What fills the window.
    pub root: Id,
    pub sheet: Sheet,
    /// Whether the theme of the system is a dark one.
    dark: bool,
    /// Whether the program wants the light colors in every theme.
    is_light: bool,
}

impl Tree {
    pub fn get(&self, id: Id) -> Option<&Element> {
        self.elements.get(id as usize)?.as_deref()
    }
    fn get_mut(&mut self, id: Id) -> Option<&mut Element> {
        self.elements.get_mut(id as usize)?.as_deref_mut()
    }
    pub fn named(&self, name: &str) -> Option<Id> {
        self.named.get(name)?.first().copied()
    }
    /// The element and all that it lies in, from the inner one out.
    pub fn outward(&self, from: Id) -> impl Iterator<Item = &Element> {
        let mut next = from;
        std::iter::from_fn(move || {
            let element = self.get(next)?;
            next = element.parent;
            Some(element)
        })
    }
    pub fn is_dark(&self) -> bool {
        self.dark && !self.is_light
    }
    fn set_dark(&mut self, dark: bool) {
        self.dark = dark;
        self.forget_all();
    }
    pub fn forget_all(&mut self) {
        self.forget_within(self.root);
    }

    /// Does what the word says. `false` when it is not about the elements.
    pub fn hear(&mut self, asked: &mut Asked) -> bool {
        match asked {
            Asked::Make(id, tag) => {
                let element = self.new_at(*id);
                element.tag = std::mem::take(tag);
            }
            Asked::Write(id, text) => {
                self.new_at(*id).text = std::mem::take(text);
                self.changed(*id);
            }
            Asked::Set(id, name, value) => self.set(*id, name, value.take()),
            Asked::Put(id, parent, before) => self.put(*id, *parent, *before),
            Asked::Drop(id) => {
                self.loosen(*id);
                self.forget(*id);
            }
            Asked::Root(id) => self.root = *id,
            Asked::Dark(dark) => self.set_dark(*dark),
            Asked::Rules(rules) => {
                self.sheet = Sheet::new(std::mem::take(rules));
                self.forget_within(self.root);
            }
            _ => return false,
        }
        true
    }
    /// The element with the number, which is a new one unless it is there.
    fn new_at(&mut self, id: Id) -> &mut Element {
        let at = id as usize;
        if self.elements.len() <= at {
            self.elements.resize_with(at + 1, || None);
        }
        self.elements[at].get_or_insert_default()
    }
    fn set(&mut self, id: Id, name: &str, value: Option<String>) {
        let Some(element) = self.get_mut(id) else {
            return;
        };
        if name == "id" {
            let before = element.get("id").map(str::to_owned);
            if let Some(before) = before {
                self.unname(&before, id);
            }
            if let Some(name) = &value {
                self.named.entry(name.clone()).or_default().push(id);
            }
        }
        if let Some(element) = self.get_mut(id) {
            element.set(name.to_owned(), value);
        }
        if !self.sheet.goes_by(name) {
            return;
        }
        if id == self.root {
            let scheme = self.sheet.value(self, id, "color-scheme");
            self.is_light = scheme == Some("light");
        }
        if !is_only_own(name) {
            self.forget_within(id);
        }
        self.changed(id);
    }
    fn unname(&mut self, name: &str, id: Id) {
        if let Some(ids) = self.named.get_mut(name) {
            ids.retain(|one| *one != id);
            if ids.is_empty() {
                self.named.remove(name);
            }
        }
    }
    fn put(&mut self, id: Id, parent: Id, before: Id) {
        self.loosen(id);
        let Some(outer) = self.get_mut(parent) else {
            return;
        };
        let at = match before {
            0 => outer.children.len(),
            _ => outer
                .children
                .iter()
                .position(|child| *child == before)
                .unwrap_or(outer.children.len()),
        };
        outer.children.insert(at, id);
        if let Some(element) = self.get_mut(id) {
            element.parent = parent;
        }
        self.forget_within(id);
        self.changed(id);
    }
    /// Takes the element out of the one it lies in.
    fn loosen(&mut self, id: Id) {
        let Some(parent) = self.get(id).map(|element| element.parent) else {
            return;
        };
        if let Some(outer) = self.get_mut(parent) {
            // Those that go are mostly at the end
            if let Some(at) = outer.children.iter().rposition(|child| *child == id) {
                outer.children.remove(at);
            }
        }
        self.changed(parent);
    }
    /// The element is gone, with all that lies in it.
    fn forget(&mut self, id: Id) {
        let Some(element) = self.elements.get_mut(id as usize).and_then(Option::take) else {
            return;
        };
        if let Some(name) = element.get("id") {
            self.unname(name, id);
        }
        for child in element.children {
            self.forget(child);
        }
    }
    /// What was made of the element, and of all that it lies in, is no longer right.
    fn changed(&mut self, id: Id) {
        let mut next = id;
        while let Some(element) = self.get_mut(next) {
            element.made = None;
            next = element.parent;
        }
    }
    fn forget_within(&mut self, id: Id) {
        let Some(element) = self.get_mut(id) else {
            return;
        };
        // What is not made has nothing made in it that goes by its look: a new look is made from the outside in
        element.made = None;
        for child in element.children.clone() {
            self.forget_within(child);
        }
    }

    /// Makes what has to be made again.
    pub fn settle(&mut self, fonts: &mut Fonts, maker: &mut Maker) {
        self.make(self.root, &Look::default(), fonts, maker);
    }
    fn make(&mut self, id: Id, around: &Look, fonts: &mut Fonts, maker: &mut Maker) {
        let dark = self.is_dark();
        let Some(element) = self.get(id) else {
            return;
        };
        if element.made.is_some() {
            return;
        }
        let look = around.within(self.sheet.all(self, element), dark);
        // A text is made with the pieces in it
        if element.tag != "text" {
            for child in element.children.clone() {
                self.make(child, &look, fonts, maker);
            }
        }
        let made = maker.make(self, id, &look, fonts);
        if let Some(element) = self.get_mut(id) {
            element.made = Some(made);
        }
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use crate::pictures::Pictures;
    use vello_common::kurbo::Rect;

    /// The elements after these words, which are written as the program writes them.
    pub fn tree_of(words: &str) -> Tree {
        let mut tree = Tree::default();
        hear(&mut tree, words);
        tree
    }
    pub fn hear(tree: &mut Tree, words: &str) {
        let words: Vec<Asked> = serde_json::from_str(words).unwrap();
        for mut word in words {
            assert!(tree.hear(&mut word));
        }
    }
    pub fn settle(tree: &mut Tree) {
        let mut maker = Maker {
            pictures: Pictures::default(),
            room: Rect::new(0.0, 0.0, 200.0, 100.0),
        };
        tree.settle(&mut Fonts::new("en"), &mut maker);
    }
    fn bounds(tree: &Tree, id: Id) -> Option<Rect> {
        tree.get(id)?.made.as_ref()?.bounds
    }
    const TWO: &str = r#"[["make",1,"div"],["root",1],["make",2,"svg"],["put",2,1,0],
        ["make",3,"g"],["set",3,"fill","light-dark(#ff0000, #0000ff)"],["put",3,2,0],
        ["make",4,"rect"],["set",4,"width","10"],["set",4,"height","20"],["put",4,3,0],
        ["make",5,"rect"],["set",5,"width","50%"],["set",5,"height","10"],["put",5,3,4]]"#;

    #[test]
    fn elements_lie_in_each_other_in_their_order() {
        let mut tree = tree_of(TWO);
        assert_eq!(tree.get(3).unwrap().children, [5, 4]);
        hear(&mut tree, r#"[["put",5,3,0]]"#);
        assert_eq!(tree.get(3).unwrap().children, [4, 5]);
        hear(&mut tree, r#"[["drop",3]]"#);
        assert!(tree.get(3).is_none() && tree.get(4).is_none());
        assert_eq!(tree.get(2).unwrap().children, [0; 0]);
    }

    #[test]
    fn only_what_changed_is_made_again() {
        let mut tree = tree_of(TWO);
        settle(&mut tree);
        assert_eq!(bounds(&tree, 1), Some(Rect::new(0.0, 0.0, 100.0, 20.0)));
        hear(&mut tree, r#"[["set",4,"transform","translate(0 30)"]]"#);
        assert!(tree.get(5).unwrap().made.is_some());
        assert!(tree.get(4).unwrap().made.is_none() && tree.get(1).unwrap().made.is_none());
        settle(&mut tree);
        assert_eq!(bounds(&tree, 1), Some(Rect::new(0.0, 0.0, 100.0, 50.0)));
    }

    #[test]
    fn a_piece_of_a_text_stands_below_the_one_before_it() {
        let mut tree = tree_of(
            r#"[["make",1,"text"],["root",1],["set",1,"y","50"],["set",1,"font-size","10"],
                ["make",2,"tspan"],["put",2,1,0],["make",3,""],["write",3,"H"],["put",3,2,0],
                ["make",4,"tspan"],["set",4,"dy","3"],["put",4,1,0],["make",5,""],["write",5,"2"],["put",5,4,0]]"#,
        );
        settle(&mut tree);
        let bounds = bounds(&tree, 1).unwrap();
        assert_eq!((bounds.y0, bounds.y1), (40.0, 56.0));
    }

    #[test]
    fn a_name_is_free_again_when_its_element_is_gone() {
        let mut tree = tree_of(TWO);
        hear(
            &mut tree,
            r#"[["set",4,"id","a"],["set",5,"id","a"],["drop",4]]"#,
        );
        assert_eq!(tree.named("a"), Some(5));
        hear(&mut tree, r#"[["set",5,"id","b"]]"#);
        assert_eq!((tree.named("a"), tree.named("b")), (None, Some(5)));
    }
}
