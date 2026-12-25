//! The fonts of the system: which of them has a letter, and how far the letter goes.
use fontique::{
    Attributes, Blob, Collection, CollectionOptions, FallbackKey, FontStyle, FontWeight, FontWidth,
    GenericFamily, Language, QueryFamily, QueryFont, QueryStatus, SourceCache,
};
use skrifa::instance::{LocationRef, NormalizedCoord, Size};
use skrifa::{FontRef, MetadataProvider};
use std::collections::HashMap;
use std::rc::Rc;
use unicode_script::{Script, UnicodeScript};
use vello_common::peniko::FontData;

/// A font as it is asked for.
#[derive(Clone, PartialEq, Eq, Hash, Debug)]
pub struct Face {
    pub families: Vec<String>,
    pub bold: bool,
    pub italic: bool,
}
impl Face {
    /// `families`: as in CSS, with commas between them.
    pub fn new(families: &str, bold: bool, italic: bool) -> Self {
        let families = families
            .split(',')
            .map(|name| name.trim().trim_matches(['"', '\'']).to_owned())
            .collect();
        Self {
            families,
            bold,
            italic,
        }
    }
}

/// A font that was found.
pub struct Font {
    pub data: FontData,
    /// The place on the axes of a font that has several weights in one file.
    place: Vec<NormalizedCoord>,
    /// Made bold or slanted by us, as the font has no such letters.
    pub embolden: bool,
    pub skew: Option<f32>,
}
impl Font {
    fn new(found: &QueryFont) -> Option<Self> {
        let font = FontRef::from_index(found.blob.as_ref(), found.index).ok()?;
        let settings = found.synthesis.variation_settings();
        let settings: Vec<_> = settings
            .map(|(tag, value)| (skrifa::Tag::new(&tag.to_bytes()), value))
            .collect();
        Some(Self {
            place: font.axes().location(settings).coords().to_vec(),
            data: FontData::new(found.blob.clone(), found.index),
            embolden: found.synthesis.embolden(),
            skew: found.synthesis.skew(),
        })
    }
    /// The place on the axes, as numbers of the font.
    pub fn coords(&self) -> Vec<i16> {
        self.place.iter().map(|part| part.to_bits()).collect()
    }
    fn read(&self) -> Option<FontRef<'_>> {
        FontRef::from_index(self.data.data.as_ref(), self.data.index).ok()
    }
    /// The letter in this font, and how far it goes in parts of the size.
    fn letter(&self, letter: char) -> Option<(u32, f32)> {
        let font = self.read()?;
        let glyph = font.charmap().map(letter)?;
        Some((glyph.to_u32(), self.width(&font, glyph)))
    }
    fn width(&self, font: &FontRef<'_>, glyph: skrifa::GlyphId) -> f32 {
        let location = LocationRef::new(&self.place);
        font.glyph_metrics(Size::new(1.0), location)
            .advance_width(glyph)
            .unwrap_or(0.0)
    }
}

/// A letter in one of the fonts.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Letter {
    pub font: usize,
    pub glyph: u32,
    /// In parts of the size.
    pub width: f32,
}
/// What is known of one face.
#[derive(Default)]
struct Known {
    own: Option<Vec<usize>>,
    others: HashMap<Script, Vec<usize>>,
    letters: HashMap<char, Letter>,
}

/// A file, which font of it, whether it is made bold, how far it leans, and where it stands on its axes.
type Cut = (u64, u32, bool, Option<i8>, Vec<NormalizedCoord>);

pub struct Fonts {
    collection: Collection,
    sources: SourceCache,
    language: Option<Language>,
    pub all: Vec<Font>,
    /// Which of `all` a file is with that look.
    places: HashMap<Cut, usize>,
    known: HashMap<Rc<Face>, Known>,
}

/// Fonts that are as wide as each other: a system has one of them.
const LIKE: &[(&str, &[&str])] = &[
    ("helvetica", &["Arial", "Liberation Sans"]),
    ("arial", &["Liberation Sans", "Helvetica"]),
    ("times new roman", &["Liberation Serif", "Times"]),
    ("courier new", &["Liberation Mono", "Courier"]),
];
/// Where a sign that belongs to no script is looked for.
const ANYWHERE: &[Script] = &[
    Script::Hiragana,
    Script::Han,
    Script::Hangul,
    Script::Arabic,
];

/// The scripts whose fonts may have the letter.
fn scripts_for(letter: char) -> impl Iterator<Item = Script> {
    let script = letter.script();
    let own = match script {
        Script::Unknown => return None.into_iter().chain([].iter().copied()),
        Script::Common | Script::Inherited => None,
        _ => Some(script),
    };
    own.into_iter().chain(ANYWHERE.iter().copied())
}

impl Fonts {
    pub fn new(language: &str) -> Self {
        Self {
            collection: Collection::new(CollectionOptions::default()),
            sources: SourceCache::default(),
            language: Language::parse(language).ok(),
            all: vec![],
            places: HashMap::new(),
            known: HashMap::new(),
        }
    }
    /// The letter in the first font that has it. An empty box where none does.
    pub fn letter(&mut self, face: &Rc<Face>, letter: char) -> Letter {
        if let Some(found) = self.known.get(face).and_then(|k| k.letters.get(&letter)) {
            return *found;
        }
        let found = self.look_for(face, letter);
        let known = self.known.entry(face.clone()).or_default();
        known.letters.insert(letter, found);
        found
    }
    fn look_for(&mut self, face: &Rc<Face>, letter: char) -> Letter {
        let own = self.own(face);
        if let Some(found) = self.first_with(&own, letter) {
            return found;
        }
        for script in scripts_for(letter) {
            let others = self.others(face, script);
            if let Some(found) = self.first_with(&others, letter) {
                return found;
            }
        }
        let font = own.first().copied().unwrap_or(0);
        let width = self.all.get(font).and_then(|font| {
            let read = font.read()?;
            Some(font.width(&read, skrifa::GlyphId::NOTDEF))
        });
        Letter {
            font,
            glyph: 0,
            width: width.unwrap_or(0.5),
        }
    }
    fn first_with(&self, fonts: &[usize], letter: char) -> Option<Letter> {
        fonts.iter().find_map(|&font| {
            let (glyph, width) = self.all.get(font)?.letter(letter)?;
            Some(Letter { font, glyph, width })
        })
    }
    /// The fonts that are asked for, as far as they are there.
    fn own(&mut self, face: &Rc<Face>) -> Vec<usize> {
        if let Some(own) = self.known.get(face).and_then(|known| known.own.clone()) {
            return own;
        }
        let mut names = vec![];
        for name in &face.families {
            if let Some(generic) = GenericFamily::parse(name) {
                names.push(QueryFamily::Generic(generic));
                continue;
            }
            names.push(QueryFamily::Named(name));
            let like = LIKE.iter().find(|(of, _)| name.eq_ignore_ascii_case(of));
            names.extend(
                like.into_iter()
                    .flat_map(|(_, like)| like.iter().map(|name| QueryFamily::Named(name))),
            );
        }
        names.push(QueryFamily::Generic(GenericFamily::SansSerif));
        let own = self.found(face, &names, None);
        self.known.entry(face.clone()).or_default().own = Some(own.clone());
        own
    }
    /// The fonts of the system for a script.
    fn others(&mut self, face: &Rc<Face>, script: Script) -> Vec<usize> {
        if let Some(others) = self
            .known
            .get(face)
            .and_then(|known| known.others.get(&script))
        {
            return others.clone();
        }
        let key = script
            .short_name()
            .parse::<fontique::Script>()
            .ok()
            .map(|script| FallbackKey::new(script, self.language.as_ref()));
        let others = self.found(face, &[], key);
        let known = self.known.entry(face.clone()).or_default();
        known.others.insert(script, others.clone());
        others
    }
    fn found(
        &mut self,
        face: &Face,
        names: &[QueryFamily<'_>],
        fallback: Option<FallbackKey>,
    ) -> Vec<usize> {
        let mut found: Vec<QueryFont> = vec![];
        let mut query = self.collection.query(&mut self.sources);
        query.set_families(names.iter().copied());
        query.set_attributes(Attributes::new(
            FontWidth::NORMAL,
            if face.italic {
                FontStyle::Italic
            } else {
                FontStyle::Normal
            },
            if face.bold {
                FontWeight::BOLD
            } else {
                FontWeight::NORMAL
            },
        ));
        if let Some(key) = fallback {
            query.set_fallbacks(key);
        }
        query.matches_with(|font| {
            found.push(font.clone());
            QueryStatus::Continue
        });
        drop(query);
        found.iter().filter_map(|font| self.keep(font)).collect()
    }
    fn keep(&mut self, found: &QueryFont) -> Option<usize> {
        let font = Font::new(found)?;
        let data: &Blob<u8> = &found.blob;
        let skew = font.skew.map(|by| by as i8);
        let key = (
            data.id(),
            found.index,
            font.embolden,
            skew,
            font.place.clone(),
        );
        let next = self.all.len();
        let at = *self.places.entry(key).or_insert(next);
        if at == next {
            self.all.push(font);
        }
        Some(at)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn letters_are_as_wide_as_they_are_in_the_font() {
        let face = Rc::new(Face::new("Helvetica, Arial, sans-serif", false, false));
        let mut fonts = Fonts::new("ja");
        assert!(fonts.letter(&face, 'W').width > fonts.letter(&face, 'i').width);
    }
}
