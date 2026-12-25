//! What is written in the attributes of a picture, as values.
use vello_common::kurbo::{Affine, Point};
use vello_common::peniko::Color;
use vello_common::peniko::color::parse_color;

/// The first number in the text: `1.5px` is 1.5.
pub fn number(text: &str) -> Option<f64> {
    let text = text.trim();
    text.parse().ok().or_else(|| {
        let end = text.find(|c: char| !(c.is_ascii_digit() || matches!(c, '.' | '-' | '+')))?;
        text[..end].parse().ok()
    })
}
pub fn numbers(text: &str) -> Vec<f64> {
    text.split([' ', ',', '\n', '\t'])
        .filter_map(|part| part.parse().ok())
        .collect()
}

/// A color, or none. Of `light-dark(…, …)` the one for that theme.
pub fn color(text: &str, dark: bool) -> Option<Color> {
    let text = text.trim();
    let Some(pair) = text
        .strip_prefix("light-dark(")
        .and_then(|rest| rest.strip_suffix(')'))
    else {
        return parse_color(text)
            .ok()
            .map(vello_common::color::DynamicColor::to_alpha_color);
    };
    let mut depth = 0;
    let comma = pair.find(|c: char| {
        match c {
            '(' => depth += 1,
            ')' => depth -= 1,
            _ => {}
        }
        c == ',' && depth == 0
    })?;
    color(
        if dark {
            &pair[comma + 1..]
        } else {
            &pair[..comma]
        },
        dark,
    )
}

/// `translate(1 2) rotate(30 5 5)`, as a picture says where a part of it is.
pub fn transform(text: &str) -> Affine {
    let mut all = Affine::IDENTITY;
    for part in text.split(')') {
        let Some((name, inside)) = part.split_once('(') else {
            continue;
        };
        let list = numbers(inside);
        let at = |i: usize| list.get(i).copied().unwrap_or(0.0);
        all *= match name.trim_matches([' ', ',', '\n']) {
            "translate" => Affine::translate((at(0), at(1))),
            "scale" => Affine::scale_non_uniform(at(0), list.get(1).copied().unwrap_or(at(0))),
            "rotate" => Affine::rotate_about(at(0).to_radians(), Point::new(at(1), at(2))),
            "matrix" => Affine::new([at(0), at(1), at(2), at(3), at(4), at(5)]),
            "skewX" => Affine::skew(at(0).to_radians().tan(), 0.0),
            "skewY" => Affine::skew(0.0, at(0).to_radians().tan()),
            _ => Affine::IDENTITY,
        };
    }
    all
}

/// The name in `url(#name)`.
pub fn reference(text: &str) -> Option<&str> {
    let inside = text.trim().strip_prefix("url(")?.strip_suffix(')')?;
    inside.trim_matches(['"', '\'']).strip_prefix('#')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pair_of_colors_goes_by_the_theme() {
        let pair = "light-dark(rgb(255, 0, 0), #00ff00)";
        assert_eq!(color(pair, false), Some(Color::from_rgb8(255, 0, 0)));
        assert_eq!(color(pair, true), Some(Color::from_rgb8(0, 255, 0)));
        assert_eq!(color("none", false), None);
    }

    #[test]
    fn transforms_follow_each_other() {
        let there = transform("translate(10 20) scale(2)") * Point::new(1.0, 1.0);
        assert_eq!(there, Point::new(12.0, 22.0));
        let turned = transform("rotate(90 5 5)") * Point::new(5.0, 0.0);
        assert!((turned - Point::new(10.0, 5.0)).hypot() < 1e-9);
    }

    #[test]
    fn numbers_may_have_a_unit() {
        assert_eq!(number("1.5px"), Some(1.5));
        assert_eq!(number("wide"), None);
        assert_eq!(numbers("4, 3 1"), [4.0, 3.0, 1.0]);
        assert_eq!(reference("url(#cut-1)"), Some("cut-1"));
    }
}
