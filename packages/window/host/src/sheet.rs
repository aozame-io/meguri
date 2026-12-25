//! How elements look that have no look of their own, as the program says it: names, values and places as in CSS.
use crate::tree::{Element, Id, Tree};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};

/// One rule as it is told.
#[derive(Clone, PartialEq, Debug, Deserialize)]
pub struct Rule {
    on: String,
    set: HashMap<String, String>,
}

/// What an element has to have: classes, and attributes with a value or with any.
#[derive(Debug, Default)]
struct Kind {
    classes: Vec<String>,
    attributes: Vec<(String, Option<String>)>,
}
/// A rule that was read.
#[derive(Debug)]
struct Read {
    /// The element itself.
    own: Kind,
    /// Those it lies in, from the inner one out, with others between them.
    around: Vec<Kind>,
    set: Vec<(String, String)>,
}
#[derive(Debug, Default)]
pub struct Sheet {
    rules: Vec<Read>,
    /// The attributes that a look goes by. Another value of any other changes nothing that is painted.
    telling: HashSet<String>,
}

impl Kind {
    /// `.name[one][two="value"]`. Nothing where there is more to it than that.
    fn read(text: &str) -> Option<Self> {
        let mut kind = Self::default();
        let mut rest = text;
        while !rest.is_empty() {
            if let Some(after) = rest.strip_prefix('[') {
                let (inside, after) = after.split_once(']')?;
                let (name, value) = match inside.split_once('=') {
                    Some((name, value)) => (name, Some(value.trim_matches(['"', '\'']).to_owned())),
                    None => (inside, None),
                };
                kind.attributes.push((name.to_owned(), value));
                rest = after;
            } else {
                let after = rest.strip_prefix('.')?;
                let end = after.find(['.', '[']).unwrap_or(after.len());
                kind.classes.push(after[..end].to_owned());
                rest = &after[end..];
            }
        }
        Some(kind)
    }
    fn is(&self, element: &Element) -> bool {
        self.attributes.iter().all(|(name, value)| {
            let found = element.get(name);
            found.is_some() && (value.is_none() || found == value.as_deref())
        }) && (self.classes.is_empty() || {
            let own = element.get("class").unwrap_or("");
            let mut names = self.classes.iter();
            names.all(|name| own.split(' ').any(|one| one == name))
        })
    }
}
impl Read {
    fn new(Rule { on, set }: Rule) -> Option<Self> {
        let kinds: Option<Vec<Kind>> = on.split_whitespace().rev().map(Kind::read).collect();
        let mut kinds = kinds?.into_iter();
        Some(Self {
            own: kinds.next()?,
            around: kinds.collect(),
            set: set.into_iter().collect(),
        })
    }
    fn is_for(&self, tree: &Tree, element: &Element) -> bool {
        if !self.own.is(element) {
            return false;
        }
        let mut outer = tree.outward(element.parent);
        let mut around = self.around.iter();
        around.all(|kind| outer.any(|element| kind.is(element)))
    }
}

/// What the pointer looks like is asked for when it is there, and is no part of what is painted.
const POINTER: &str = "cursor";

impl Sheet {
    pub fn new(rules: Vec<Rule>) -> Self {
        let rules: Vec<Read> = rules.into_iter().filter_map(Read::new).collect();
        let telling = rules
            .iter()
            .filter(|rule| rule.set.iter().any(|(name, _)| name != POINTER))
            .flat_map(|rule| std::iter::once(&rule.own).chain(&rule.around))
            .flat_map(|kind| kind.attributes.iter().map(|(name, _)| name.clone()))
            .collect();
        Self { rules, telling }
    }
    /// Whether what is painted may go by this attribute. An attribute of a picture always counts.
    pub fn goes_by(&self, name: &str) -> bool {
        !(name.starts_with("data-") || name.starts_with("aria-")) || self.telling.contains(name)
    }
    /// All that is said of the look of the element. What comes later counts more.
    pub fn all<'a>(
        &'a self,
        tree: &'a Tree,
        element: &'a Element,
    ) -> impl Iterator<Item = (&'a str, &'a str)> {
        // The most elements are parts that no rule is for
        let is_named = |(name, _): (&str, &str)| name == "class" || name.starts_with("data-");
        let rules: &[Read] = if element.attributes().any(is_named) {
            &self.rules
        } else {
            &[]
        };
        let named = rules
            .iter()
            .filter(move |rule| rule.is_for(tree, element))
            .flat_map(|rule| &rule.set)
            .map(|(name, value)| (name.as_str(), value.as_str()));
        let style = element.get("style").unwrap_or("").split(';');
        let own = style.filter_map(|line| {
            let (name, value) = line.split_once(':')?;
            Some((name.trim(), value.trim()))
        });
        element.attributes().chain(named).chain(own)
    }
    pub fn value<'a>(&'a self, tree: &'a Tree, id: Id, name: &str) -> Option<&'a str> {
        let all = self.all(tree, tree.get(id)?);
        all.filter(|(own, _)| *own == name).last().map(|(_, v)| v)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tree::tests::tree_of;

    fn sheet() -> Sheet {
        let rules = r#"[
            {"on": ".over", "set": {"pointer-events": "none"}},
            {"on": ".over [data-part=\"dot\"]", "set": {"fill": "red"}},
            {"on": ".place[data-tool=\"pen\"] .over [data-part]", "set": {"cursor": "crosshair"}},
            {"on": "p > a:hover", "set": {"fill": "blue"}}
        ]"#;
        Sheet::new(serde_json::from_str(rules).unwrap())
    }

    #[test]
    fn a_rule_is_for_those_in_the_right_place() {
        let tree = tree_of(
            r#"[["make",1,"div"],["set",1,"class","big place"],["root",1],
            ["make",2,"svg"],["set",2,"class","over"],["put",2,1,0],
            ["make",3,"rect"],["set",3,"data-part","dot"],["set",3,"fill","green"],["put",3,2,0],
            ["make",4,"rect"],["set",4,"data-part","dot"],["put",4,1,0]]"#,
        );
        let sheet = sheet();
        assert_eq!(sheet.value(&tree, 3, "fill"), Some("red"));
        assert_eq!(sheet.value(&tree, 3, "cursor"), None);
        assert_eq!(sheet.value(&tree, 4, "fill"), None);
    }

    #[test]
    fn only_some_attributes_change_what_is_painted() {
        let sheet = sheet();
        assert!(sheet.goes_by("data-part") && sheet.goes_by("fill"));
        assert!(!sheet.goes_by("data-tool") && !sheet.goes_by("aria-label"));
    }
}
