//! The part of the page that the window draws itself (`packages/layer`), for an app that wants it. Without the feature `layer` there is
//! nothing to it, and the page paints all of itself.
use std::rc::Rc;
use tao::window::Window;
use wry::{WebView, WebViewBuilder};

/// It has to be gone before its window is.
#[cfg(not(feature = "layer"))]
pub struct Drawn;
#[cfg(not(feature = "layer"))]
impl Drawn {
    pub fn new(_window: &Window, _language: &str, _pass: &str) -> Self {
        Self
    }
    #[expect(clippy::unused_self, reason = "it says something with the feature")]
    pub fn say_to<'a>(&self, builder: WebViewBuilder<'a>) -> WebViewBuilder<'a> {
        builder
    }
    #[expect(clippy::unused_self, reason = "it says something with the feature")]
    pub fn lay_over(&self, _view: &Rc<WebView>) {}
}

/// It has to be gone before its window is. Nothing where no graphics card can draw.
#[cfg(feature = "layer")]
pub struct Drawn(Option<layer::Layer>);
#[cfg(feature = "layer")]
impl Drawn {
    /// `pass`: the word that only the page itself knows.
    pub fn new(window: &Window, language: &str, pass: &str) -> Self {
        #[cfg(target_os = "linux")]
        let made = {
            use tao::platform::unix::WindowExtUnix;
            let within = window.default_vbox().ok_or("the window has no room");
            within.map_or_else(
                |error| Err(error.into()),
                |within| layer::Layer::new(within, language, pass),
            )
        };
        #[cfg(not(target_os = "linux"))]
        let made = layer::Layer::new(window, language, pass);
        if let Err(error) = &made {
            eprintln!("shell: the page draws all of itself: {error}");
        }
        Self(made.ok())
    }
    pub fn say_to<'a>(&self, builder: WebViewBuilder<'a>) -> WebViewBuilder<'a> {
        let Some(layer) = &self.0 else {
            return builder;
        };
        let hear = layer.ears();
        builder
            .with_initialization_script_for_main_only(
                crate::window::of_page_itself(&layer.script()),
                true,
            )
            .with_ipc_handler(move |said| hear(said.body()))
    }
    pub fn lay_over(&self, view: &Rc<WebView>) {
        if let Some(layer) = &self.0 {
            // The page is gone with its window, whoever else knows it
            layer.lay_over(Page(Rc::downgrade(view)));
        }
    }
}

#[cfg(feature = "layer")]
struct Page(std::rc::Weak<WebView>);
#[cfg(feature = "layer")]
impl layer::View for Page {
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
