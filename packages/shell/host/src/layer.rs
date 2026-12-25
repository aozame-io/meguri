//! The part of the page that the window draws itself (`packages/layer`), for an app that wants it.
use layer::{Layer, View};
use std::rc::{Rc, Weak};
use tao::window::Window;
use wry::WebView;
use wry::http::Request;

/// The page does not live longer than its window for this.
struct Page(Weak<WebView>);
impl View for Page {
    fn run(&self, script: &str) {
        if let Some(view) = self.0.upgrade()
            && let Err(error) = view.evaluate_script(script)
        {
            eprintln!("shell: the page does not hear: {error}");
        }
    }
    fn focus(&self) {
        if let Some(view) = self.0.upgrade() {
            // A page without the keyboard is still drawn
            let _ = view.focus();
        }
    }
}

/// Nothing where it cannot be: the page paints all of itself then.
pub fn begin(window: &Window, language: &str, pass: &str) -> Option<Layer> {
    #[cfg(target_os = "linux")]
    let within = {
        use tao::platform::unix::WindowExtUnix;
        window.default_vbox()?
    };
    #[cfg(not(target_os = "linux"))]
    let within = window;
    match Layer::new(within, language, pass) {
        Ok(layer) => Some(layer),
        Err(error) => {
            eprintln!("shell: the page draws all of itself: {error}");
            None
        }
    }
}
pub fn hears(layer: &Layer) -> impl Fn(Request<String>) + 'static {
    let hear = layer.ears();
    move |said| hear(said.body())
}
pub fn lay_over(layer: &Layer, view: &Rc<WebView>) {
    layer.lay_over(Page(Rc::downgrade(view)));
}
