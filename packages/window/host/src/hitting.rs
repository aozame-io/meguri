//! Which element is under the pointer, and how the pointer looks over it.
use crate::look::Hits;
use crate::made::{Form, Made, What};
use crate::tree::{Id, Tree};
use vello_common::kurbo::{Affine, ParamCurveNearest, Point, Rect, Shape};
use vello_common::peniko::Fill;

/// The topmost element there; `0` where none is.
pub fn hit(tree: &Tree, at: Point) -> Id {
    within(tree, tree.root, Affine::IDENTITY, at).unwrap_or(0)
}

fn within(tree: &Tree, id: Id, outer: Affine, at: Point) -> Option<Id> {
    let element = tree.get(id)?;
    let made = element.made.as_ref()?;
    if !outer.transform_rect_bbox(made.bounds?).contains_closed(at) {
        return None;
    }
    let place = outer * made.at;
    let own = place.inverse() * at;
    if let Some(clip) = &made.clip
        && !clip.contains(own)
    {
        return None;
    }
    if matches!(made.what, What::Group) {
        let mut inside = element.children.iter().rev();
        return inside.find_map(|child| within(tree, *child, place, at));
    }
    is_on(made, own).then_some(id)
}

trait Closed {
    fn contains_closed(&self, at: Point) -> bool;
}
impl Closed for Rect {
    /// Also on the edge: a level line has no height.
    fn contains_closed(&self, at: Point) -> bool {
        at.x >= self.x0 && at.x <= self.x1 && at.y >= self.y0 && at.y <= self.y1
    }
}

fn is_on(made: &Made, at: Point) -> bool {
    if made.hits == Hits::Nowhere {
        return false;
    }
    match &made.what {
        What::Group | What::Aside => false,
        What::Text(text) => text.bounds.contains(at),
        What::Picture(shown) => shown.place.contains(at),
        What::Form(form) => is_on_form(form, made.hits, at),
    }
}
fn is_on_form(form: &Form, hits: Hits, at: Point) -> bool {
    let is_whole = hits == Hits::All;
    if (is_whole || (hits == Hits::Painted && form.fill.is_some())) && is_in(form, at) {
        return true;
    }
    let Some((_, pen)) = &form.line else {
        return false;
    };
    let far = (pen.width / 2.0).powi(2);
    let mut parts = form.path.segments();
    parts.any(|part| part.nearest(at, 0.1).distance_sq <= far)
}
fn is_in(form: &Form, at: Point) -> bool {
    let around = form.path.winding(at);
    match form.rule {
        Fill::NonZero => around != 0,
        Fill::EvenOdd => around % 2 != 0,
    }
}

/// How the pointer looks over that element, by its name in CSS.
pub fn cursor_over(tree: &Tree, on: Id) -> &str {
    let mut next = if on == 0 { tree.root } else { on };
    while let Some(element) = tree.get(next) {
        let said = tree.sheet.value(tree, next, "cursor");
        if let Some(name) = said.filter(|name| *name != "inherit") {
            return name;
        }
        next = element.parent;
    }
    "default"
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tree::tests::{hear, settle, tree_of};

    const LAID: &str = r##"[["make",1,"div"],["root",1],["make",2,"g"],["put",2,1,0],
        ["make",3,"path"],["set",3,"d","M0 0H40V40H0Z"],["set",3,"fill","none"],["set",3,"stroke","#000"],["put",3,2,0],
        ["make",4,"path"],["set",4,"d","M0 50H40"],["set",4,"stroke","transparent"],["set",4,"stroke-width","12"],["put",4,2,0]]"##;

    #[test]
    fn only_what_is_painted_is_hit() {
        let mut tree = tree_of(LAID);
        settle(&mut tree);
        assert_eq!(hit(&tree, Point::new(20.0, 20.0)), 0);
        assert_eq!(hit(&tree, Point::new(0.2, 20.0)), 3);
        assert_eq!(hit(&tree, Point::new(20.0, 55.0)), 4);
        hear(&mut tree, r#"[["set",3,"pointer-events","all"]]"#);
        settle(&mut tree);
        assert_eq!(hit(&tree, Point::new(20.0, 20.0)), 3);
    }

    #[test]
    fn what_is_cut_off_or_out_of_the_way_is_not_hit() {
        let mut tree = tree_of(LAID);
        hear(
            &mut tree,
            r#"[["set",3,"pointer-events","all"],["make",5,"clipPath"],["set",5,"id","cut"],["put",5,1,0],
            ["make",6,"rect"],["set",6,"width","10"],["set",6,"height","99"],["put",6,5,0],["set",2,"clip-path","url(#cut)"]]"#,
        );
        settle(&mut tree);
        assert_eq!(hit(&tree, Point::new(5.0, 20.0)), 3);
        assert_eq!(hit(&tree, Point::new(20.0, 20.0)), 0);
        hear(&mut tree, r#"[["set",3,"pointer-events","none"]]"#);
        settle(&mut tree);
        assert_eq!(hit(&tree, Point::new(5.0, 20.0)), 0);
    }

    #[test]
    fn the_pointer_looks_as_the_innermost_says() {
        let mut tree = tree_of(LAID);
        assert_eq!(cursor_over(&tree, 3), "default");
        hear(
            &mut tree,
            r#"[["set",2,"style","fill: none; cursor: move"],["set",4,"style","cursor: copy"]]"#,
        );
        assert_eq!(
            (cursor_over(&tree, 3), cursor_over(&tree, 4)),
            ("move", "copy")
        );
    }
}
