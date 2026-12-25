//! The fonts of the system: which of them has a letter, and how far the letter goes. The program asks for that too (`--letters`),
//! so that a line of a text is as long on both sides.
use fontique::{
    Attributes, Blob, Collection, CollectionOptions, FallbackKey, FontStyle, FontWeight, FontWidth,
    GenericFamily, Language, QueryFamily, QueryFont, QueryStatus, SourceCache,
};
use serde::{Deserialize, Serialize};
use skrifa::instance::{LocationRef, NormalizedCoord, Size};
use skrifa::{FontRef, MetadataProvider};
use std::collections::HashMap;
use std::rc::Rc;
use unicode_script::{Script, UnicodeScript};
use vello_common::peniko::FontData;

/// A font as it is asked for.
#[derive(Clone, PartialEq, Eq, Hash, Debug, Deserialize)]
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
    /// How far each letter goes, by its number. Less than nothing for one that is not in the font.
    fn table(&self) -> Vec<f32> {
        let mut table = vec![-1.0; LAST as usize + 1];
        let Some(font) = self.read() else {
            return table;
        };
        let metrics = font.glyph_metrics(Size::new(1.0), LocationRef::new(&self.place));
        for (number, glyph) in font.charmap().mappings() {
            if let Some(place) = table.get_mut(number as usize) {
                *place = metrics.advance_width(glyph).unwrap_or(0.0);
            }
        }
        table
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

/// How far each letter goes, as `src/letters.ts` reads it.
#[derive(Serialize)]
pub struct Widths {
    missing: f32,
    runs: Vec<(u32, Vec<f32>)>,
}
/// Up to there are the letters that are written; what is after them is as wide as a letter that no font has.
const LAST: u32 = 0x3_FFFF;
/// What no letter is at: the parts of a longer number, and places for private signs.
const NO_LETTERS: std::ops::RangeInclusive<u32> = 0xD800..=0xF8FF;

pub fn widths(face: Face, language: &str) -> Widths {
    let mut fonts = Fonts::new(language);
    let face = Rc::new(face);
    let missing = fonts.letter(&face, '\u{10FFFF}').width;
    let own = fonts.own(&face);
    let mut tables: HashMap<usize, Vec<f32>> = HashMap::new();
    let mut runs: Vec<(u32, Vec<f32>)> = vec![];
    for number in (0x20..=LAST).filter(|number| !NO_LETTERS.contains(number)) {
        let Some(letter) = char::from_u32(number) else {
            continue;
        };
        let mut in_one_of = |fonts: &Fonts, places: &[usize]| {
            places.iter().find_map(|&place| {
                let table = tables
                    .entry(place)
                    .or_insert_with(|| fonts.all[place].table());
                let width = *table.get(number as usize)?;
                (width >= 0.0).then_some(width)
            })
        };
        let width = in_one_of(&fonts, &own).or_else(|| {
            scripts_for(letter).find_map(|script| {
                let others = fonts.others(&face, script);
                in_one_of(&fonts, &others)
            })
        });
        let Some(width) = width else {
            continue;
        };
        let width = (width * 1e5).round() / 1e5;
        match runs.last_mut() {
            Some((first, run)) if *first + run.len() as u32 == number => run.push(width),
            _ => runs.push((number, vec![width])),
        }
    }
    Widths { missing, runs }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_letter_is_as_wide_for_the_program_as_in_the_window() {
        let face = Face::new("Helvetica, Arial, sans-serif", false, false);
        let mut fonts = Fonts::new("ja");
        let widths = widths(face.clone(), "ja");
        let face = Rc::new(face);
        let wide = fonts.letter(&face, 'W').width;
        assert!(wide > fonts.letter(&face, 'i').width);
        let (first, run) = &widths.runs[0];
        let told = run[('W' as u32 - first) as usize];
        assert!((told - wide).abs() < 1e-4);
    }
}
