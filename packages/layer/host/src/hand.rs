//! What the hand does over the drawing, as the page is told of it.
use crate::talk::{Held, Press, Spot, Told};
use std::collections::VecDeque;
use std::time::{Duration, Instant};
use vello_common::kurbo::Point;

/// The place is in the units of the page, from the corner of the drawing. A button is told of by its number in a browser.
#[derive(Clone, Copy, Debug)]
pub enum Moved {
    To(Point, Held),
    Down(Point, u8, Held),
    Up(Point, u8, Held),
    /// How far the page would go, to the right and down.
    Wheel(Point, f64, f64, Held),
    Left,
}

/// How soon and how near the second press of a double click comes.
const TWICE: (Duration, f64) = (Duration::from_millis(500), 4.0);

#[derive(Default)]
pub struct Hand {
    at: Point,
    button: Option<u8>,
    pressed: Option<(Instant, Point, u8)>,
    clicks: u8,
    /// What is still to be told.
    next: VecDeque<Told>,
    /// How much the page was told of and has not dealt with yet.
    waiting: u32,
}

impl Hand {
    pub fn at(&self) -> Point {
        self.at
    }
    /// The page has dealt with one that it was told.
    pub fn done(&mut self) {
        self.waiting = self.waiting.saturating_sub(1);
    }
    /// What the page is told now. A pointer moves more often than a large drawing can follow, so the last of its places waits.
    pub fn next(&mut self) -> Option<Told> {
        let may_wait = matches!(self.next.front()?, Told::Move(_) | Told::Wheel { .. });
        if may_wait && self.next.len() == 1 && self.waiting > 0 {
            return None;
        }
        self.waiting += 1;
        self.next.pop_front()
    }
    /// `on`: the number of the element that is at a place.
    pub fn moved(&mut self, moved: Moved, on: impl Fn(Point) -> u32) {
        let spot = |at: Point, held| Spot {
            x: at.x,
            y: at.y,
            on: on(at),
            held,
        };
        let told = match moved {
            Moved::To(at, held) => {
                self.at = at;
                Told::Move(self.press(spot(at, held), self.button.unwrap_or(0)))
            }
            Moved::Down(at, button, held) => {
                self.at = at;
                self.count(at, button);
                self.button = Some(button);
                Told::Down(self.press(spot(at, held), button))
            }
            Moved::Up(at, button, held) => {
                self.at = at;
                self.button = None;
                Told::Up(self.press(spot(at, held), button))
            }
            Moved::Wheel(at, dx, dy, held) => {
                self.at = at;
                let spot = spot(at, held);
                Told::Wheel { spot, dx, dy }
            }
            // A line that is pulled out of the drawing is still held
            Moved::Left if self.button.is_some() => return,
            Moved::Left => Told::Leave,
        };
        self.add(told);
    }
    fn press(&self, spot: Spot, button: u8) -> Press {
        Press {
            spot,
            button,
            clicks: self.clicks.max(1),
        }
    }
    fn count(&mut self, at: Point, button: u8) {
        let now = Instant::now();
        let (soon, near) = TWICE;
        let is_twice = self.clicks == 1
            && self.pressed.is_some_and(|(then, place, before)| {
                before == button && now - then < soon && place.distance(at) < near
            });
        self.clicks = if is_twice { 2 } else { 1 };
        self.pressed = Some((now, at, button));
    }
    /// Only the last place counts, and all the ways of the wheel together.
    fn add(&mut self, told: Told) {
        match (self.next.back_mut(), &told) {
            (Some(last @ Told::Move(_)), Told::Move(_)) => *last = told,
            (
                Some(Told::Wheel {
                    spot: before,
                    dx: across,
                    dy: down,
                }),
                Told::Wheel { spot, dx, dy },
            ) if before.held == spot.held => {
                *before = *spot;
                *across += dx;
                *down += dy;
            }
            _ => self.next.push_back(told),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const HERE: Point = Point::new(5.0, 6.0);
    fn told(hand: &mut Hand, moved: Moved) -> Vec<Told> {
        hand.moved(moved, |_| 7);
        std::iter::from_fn(|| hand.next()).collect()
    }
    fn held() -> Held {
        Held::default()
    }

    #[test]
    fn a_pointer_that_is_faster_than_the_page_waits() {
        let mut hand = Hand::default();
        assert_eq!(told(&mut hand, Moved::To(HERE, held())).len(), 1);
        assert_eq!(told(&mut hand, Moved::To(HERE, held())).len(), 0);
        let there = Point::new(9.0, 9.0);
        assert_eq!(told(&mut hand, Moved::To(there, held())).len(), 0);
        hand.done();
        let Some(Told::Move(last)) = hand.next() else {
            panic!("the last place is told")
        };
        assert_eq!((last.spot.x, last.spot.on), (9.0, 7));
        assert_eq!(hand.next(), None);
    }

    #[test]
    fn a_press_never_waits_and_comes_after_the_move_before_it() {
        let mut hand = Hand::default();
        told(&mut hand, Moved::To(HERE, held()));
        told(&mut hand, Moved::To(HERE, held()));
        let all = told(&mut hand, Moved::Down(HERE, 0, held()));
        assert!(matches!(all[..], [Told::Move(_), Told::Down(_)]));
    }

    #[test]
    fn the_wheel_adds_up() {
        let mut hand = Hand::default();
        told(&mut hand, Moved::To(HERE, held()));
        told(&mut hand, Moved::Wheel(HERE, 0.0, 50.0, held()));
        told(&mut hand, Moved::Wheel(HERE, 1.0, 50.0, held()));
        hand.done();
        assert!(matches!(
            hand.next(),
            Some(Told::Wheel {
                dx: 1.0,
                dy: 100.0,
                ..
            })
        ));
    }

    #[test]
    fn the_second_press_at_a_place_is_a_double_click_and_the_third_is_not() {
        let mut hand = Hand::default();
        let mut clicks = || match &told(&mut hand, Moved::Down(HERE, 0, held()))[..] {
            [Told::Down(press)] => press.clicks,
            _ => 0,
        };
        assert_eq!([clicks(), clicks(), clicks()], [1, 2, 1]);
    }
}
