//! What of the page and of the board over it is seen where. The board is cut: at each place either the page or the
//! drawing is seen, and is what the pointer is on.

/// Left, top, width and height, in the units of the page.
pub type Place = [f64; 4];
/// The same, and how round the corners are.
pub type Patch = [f64; 5];
/// In the dots of the screen.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Strip {
    pub left: i32,
    pub top: i32,
    pub width: i32,
    pub height: i32,
}

/// The patch as strips from one side to the other: only its round corners need more than one.
pub fn strips(patch: Patch, from: (f64, f64), scale: f64) -> Vec<Strip> {
    let [left, top, width, height, round] = patch;
    let edge = |at: f64| (at * scale).round() as i32;
    let (left, right) = (edge(left - from.0), edge(left + width - from.0));
    let (top, bottom) = (edge(top - from.1), edge(top + height - from.1));
    if right <= left || bottom <= top {
        return vec![];
    }
    let strip = |left, top, right, bottom| Strip {
        left,
        top,
        width: right - left,
        height: bottom - top,
    };
    let most = f64::from((right - left).min(bottom - top)) / 2.0;
    let round = (round * scale).min(most);
    let rows = round.floor() as i32;
    let mut all = vec![strip(left, top + rows, right, bottom - rows)];
    for row in 0..rows {
        let up = round - f64::from(row) - 0.5;
        let in_by = (round - (round * round - up * up).max(0.0).sqrt()).round() as i32;
        all.push(strip(left + in_by, top + row, right - in_by, top + row + 1));
        all.push(strip(
            left + in_by,
            bottom - row - 1,
            right - in_by,
            bottom - row,
        ));
    }
    all.retain(|one| one.width > 0 && one.height > 0);
    all
}

/// What is left of the whole without the holes, for a system that is told what is to be seen.
#[cfg(any(target_os = "macos", test))]
pub fn around(holes: &[Strip], width: i32, height: i32) -> Vec<Strip> {
    let mut rows = vec![0, height];
    rows.extend(holes.iter().flat_map(|one| [one.top, one.top + one.height]));
    rows.retain(|row| (0..=height).contains(row));
    rows.sort_unstable();
    rows.dedup();
    let mut all = vec![];
    for row in rows.windows(2) {
        let (top, bottom) = (row[0], row[1]);
        let mut across: Vec<(i32, i32)> = holes
            .iter()
            .filter(|one| one.top <= top && one.top + one.height >= bottom)
            .map(|one| (one.left, one.left + one.width))
            .collect();
        across.sort_unstable();
        across.push((width, width));
        let mut from = 0;
        for (left, right) in across {
            let end = left.min(width);
            if end > from {
                all.push(Strip {
                    left: from,
                    top,
                    width: end - from,
                    height: bottom - top,
                });
            }
            from = from.max(right);
        }
    }
    all
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_left_lies_around_the_holes() {
        let hole = |left, top, width, height| Strip {
            left,
            top,
            width,
            height,
        };
        // Two that lie over each other, and one that reaches out of the whole
        let holes = [
            hole(10, 10, 30, 30),
            hole(20, 20, 30, 30),
            hole(90, -5, 30, 15),
        ];
        let left = around(&holes, 100, 100);
        let is_in = |all: &[Strip], x: i32, y: i32| {
            let within = |one: &&Strip| {
                (one.left..one.left + one.width).contains(&x)
                    && (one.top..one.top + one.height).contains(&y)
            };
            all.iter().filter(within).count()
        };
        for (x, y) in (0..100).flat_map(|x| (0..100).map(move |y| (x, y))) {
            let expected = usize::from(is_in(&holes, x, y) == 0);
            assert_eq!(is_in(&left, x, y), expected, "{x}, {y}");
        }
    }

    #[test]
    fn a_square_patch_is_one_strip() {
        let all = strips([110.0, 60.0, 20.0, 10.0, 0.0], (100.0, 50.0), 2.0);
        let whole = Strip {
            left: 20,
            top: 20,
            width: 40,
            height: 20,
        };
        assert_eq!(all, [whole]);
    }

    #[test]
    fn round_corners_are_left_to_the_drawing() {
        let all = strips([0.0, 0.0, 20.0, 20.0, 8.0], (0.0, 0.0), 1.0);
        let dots: i32 = all.iter().map(|one| one.width * one.height).sum();
        // Four corners of 8 by 8, of which a quarter of a circle is kept
        assert!((330..=358).contains(&dots), "{dots}");
        assert!(all.iter().all(|one| one.top != 0 || one.left > 3));
    }

    #[test]
    fn nothing_has_no_strip() {
        assert_eq!(strips([5.0, 5.0, 0.0, 10.0, 4.0], (0.0, 0.0), 1.0), []);
    }
}
