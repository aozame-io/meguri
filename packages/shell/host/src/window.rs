//! The windows of the app, each with a web view that fills it.
use crate::asked::{Answer, Asked, Choice, Given, answer, failed, is_from_page, json};
use crate::files::Files;
use crate::page::Page;
use crate::system;
use std::collections::HashMap;
use std::error::Error;
use std::hash::{BuildHasher, Hasher, RandomState};
use std::path::PathBuf;
use std::rc::Rc;
use std::sync::Arc;
use tao::dpi::LogicalSize;
use tao::event_loop::{EventLoopProxy, EventLoopWindowTarget};
use tao::window::{Window, WindowBuilder, WindowId};
use wry::http::{Request, StatusCode};
use wry::{NewWindowResponse, RequestAsyncResponder, WebContext, WebView, WebViewBuilder};

/// What has to be done on the first thread, where the windows are.
pub enum News {
    Title(WindowId, String),
    Choose(WindowId, Choice, RequestAsyncResponder),
    /// The page has said whether it would lose something.
    Closing(WindowId, bool),
    Close(WindowId),
}

struct Shown {
    /// Gone before the window that it is in.
    #[cfg(feature = "layer")]
    _layer: Option<layer::Layer>,
    window: Window,
    view: Rc<WebView>,
    files: Arc<Files>,
    /// The page was asked whether it may be closed, and has not said it yet.
    is_asked: bool,
}
pub struct App {
    name: String,
    page: Arc<Page>,
    added: String,
    news: EventLoopProxy<News>,
    /// Where the web view keeps what the page stores.
    context: WebContext,
    language: String,
    windows: HashMap<WindowId, Shown>,
}

/// The page has this address in every web view; `app.localhost` is how Windows writes it.
const ADDRESS: &str = "app://localhost/";
const ON_WINDOWS: &str = "http://app.localhost/";
const QUESTIONS: &str = "/~shell/";

/// A word that nobody can guess: `RandomState` begins with numbers from the system.
fn pass() -> String {
    let some = || RandomState::new().build_hasher().finish();
    format!("{:016x}{:016x}", some(), some())
}
fn is_own(address: &str) -> bool {
    [ADDRESS, ON_WINDOWS]
        .iter()
        .any(|own| address.starts_with(own))
}

/// What a window answers to its page.
struct Host {
    id: WindowId,
    page: Arc<Page>,
    files: Arc<Files>,
    launched: Option<PathBuf>,
    pass: String,
    news: EventLoopProxy<News>,
}
impl Host {
    fn answer(self: &Arc<Self>, request: Request<Vec<u8>>, responder: RequestAsyncResponder) {
        let host = self.clone();
        // A large file must not hold the windows up
        std::thread::spawn(move || {
            if let Some((answer, responder)) = host.now(&request, responder) {
                responder.respond(answer);
            }
        });
    }
    /// Nothing when the first thread will answer.
    fn now(
        &self,
        request: &Request<Vec<u8>>,
        responder: RequestAsyncResponder,
    ) -> Option<(Answer, RequestAsyncResponder)> {
        let path = request.uri().path();
        let Some(name) = path.strip_prefix(QUESTIONS) else {
            let read = self.page.read(path);
            let answer = read.map(|(body, kind)| answer(StatusCode::OK, kind, body));
            return Some((answer.unwrap_or_else(|error| failed(&error)), responder));
        };
        let empty = |status| answer(status, "text/plain", vec![]);
        if !is_from_page(request, &self.pass) {
            return Some((empty(StatusCode::FORBIDDEN), responder));
        }
        let answer = match Asked::read(name, request.body()) {
            None => empty(StatusCode::BAD_REQUEST),
            Some(Asked::Launched) => {
                let given = self.launched.iter();
                let given: Vec<_> = given.map(|path| Given::new(&self.files, path)).collect();
                json(&given)
            }
            Some(Asked::Read(number)) => match self.files.read(number) {
                Ok((body, at)) => {
                    let mut answer = answer(StatusCode::OK, "application/octet-stream", body);
                    answer.headers_mut().insert("x-written", at.into());
                    answer
                }
                Err(error) => failed(&error),
            },
            Some(Asked::Write(number)) => match self.files.write(number, request.body()) {
                Ok(()) => empty(StatusCode::OK),
                Err(error) => failed(&error),
            },
            Some(Asked::Choose(choice)) => {
                self.tell(News::Choose(self.id, choice, responder));
                return None;
            }
            Some(Asked::Closing(loses)) => {
                self.tell(News::Closing(self.id, loses));
                empty(StatusCode::OK)
            }
        };
        Some((answer, responder))
    }
    fn tell(&self, news: News) {
        // An app that has ended has nothing more to do
        let _ = self.news.send_event(news);
    }
}

impl App {
    pub fn new(
        name: String,
        page: Arc<Page>,
        added: String,
        news: EventLoopProxy<News>,
    ) -> Result<Self, Box<dyn Error>> {
        Ok(Self {
            context: WebContext::new(Some(system::kept_in(&name)?)),
            language: system::language(),
            name,
            page,
            added,
            news,
            windows: HashMap::new(),
        })
    }
    pub fn is_done(&self) -> bool {
        self.windows.is_empty()
    }
    pub fn open(
        &mut self,
        events: &EventLoopWindowTarget<News>,
        file: Option<PathBuf>,
    ) -> Result<(), Box<dyn Error>> {
        let window = WindowBuilder::new()
            .with_title(&self.name)
            .with_inner_size(LogicalSize::new(1280.0, 800.0))
            .build(events)?;
        let id = window.id();
        let files = Arc::new(Files::default());
        let host = Arc::new(Host {
            id,
            page: self.page.clone(),
            files: files.clone(),
            launched: file,
            pass: pass(),
            news: self.news.clone(),
        });
        let added = format!(
            "(() => {{ const PASS = \"{}\";\n{}\n}})();",
            host.pass, self.added
        );
        #[cfg(feature = "layer")]
        let drawn = crate::layer::begin(&window, &self.language, &host.pass);
        let titled = host.clone();
        let builder = WebViewBuilder::new_with_web_context(&mut self.context)
            .with_asynchronous_custom_protocol("app".into(), move |_, request, responder| {
                host.answer(request, responder);
            })
            .with_initialization_script_for_main_only(added, true)
            .with_clipboard(true)
            .with_devtools(cfg!(debug_assertions))
            .with_document_title_changed_handler(move |title| titled.tell(News::Title(id, title)))
            // The window shows its own page, and the browser all others
            .with_navigation_handler(|address| {
                let stays =
                    is_own(&address) || address == "about:blank" || address == "about:srcdoc";
                if !stays {
                    system::visit(&address);
                }
                stays
            })
            .with_new_window_req_handler(|address, _| {
                system::visit(&address);
                NewWindowResponse::Deny
            })
            .with_url(ADDRESS);
        #[cfg(feature = "layer")]
        let builder = match &drawn {
            Some(layer) => builder
                .with_initialization_script_for_main_only(layer.script(), true)
                .with_ipc_handler(crate::layer::hears(layer)),
            None => builder,
        };
        #[cfg(target_os = "linux")]
        let view = {
            use tao::platform::unix::WindowExtUnix;
            use wry::WebViewBuilderExtUnix;
            builder.build_gtk(window.default_vbox().ok_or("the window has no room")?)?
        };
        #[cfg(not(target_os = "linux"))]
        let view = builder.build(&window)?;
        let view = Rc::new(view);
        #[cfg(feature = "layer")]
        if let Some(layer) = &drawn {
            crate::layer::lay_over(layer, &view);
        }
        let shown = Shown {
            #[cfg(feature = "layer")]
            _layer: drawn,
            window,
            view,
            files,
            is_asked: false,
        };
        self.windows.insert(id, shown);
        Ok(())
    }
    /// Asks the page first. A second press closes the window of a page that does not answer.
    pub fn ask_to_close(&mut self, id: WindowId) {
        let Some(shown) = self.windows.get_mut(&id) else {
            return;
        };
        let is_silent = std::mem::replace(&mut shown.is_asked, true);
        if is_silent || shown.view.evaluate_script("shellMayClose()").is_err() {
            self.windows.remove(&id);
        }
    }
    pub fn hear(&mut self, news: News) {
        match news {
            News::Title(id, title) => {
                if let Some(shown) = self.windows.get(&id) {
                    let title = if title.is_empty() { &self.name } else { &title };
                    shown.window.set_title(title);
                }
            }
            News::Choose(id, choice, responder) => {
                let Some(shown) = self.windows.get(&id) else {
                    return;
                };
                let paths = system::choose(&shown.window, &choice);
                let files = shown.files.clone();
                system::wait(paths, move |paths| {
                    let given = paths.iter().map(|path| Given::new(&files, path));
                    responder.respond(json(&given.collect::<Vec<_>>()));
                });
            }
            News::Closing(id, false) | News::Close(id) => drop(self.windows.remove(&id)),
            News::Closing(id, true) => {
                let Some(shown) = self.windows.get_mut(&id) else {
                    return;
                };
                shown.is_asked = false;
                let leaves = system::may_leave(&shown.window, &self.name, &self.language);
                let news = self.news.clone();
                system::wait(leaves, move |leaves| {
                    if leaves {
                        let _ = news.send_event(News::Close(id));
                    }
                });
            }
        }
    }
}

/// Without these a Mac has no keys for the clipboard, nor to quit.
#[cfg(target_os = "macos")]
pub fn menu() -> Result<muda::Menu, Box<dyn Error>> {
    use muda::{Menu, PredefinedMenuItem as Item, Submenu};
    let app = Submenu::with_items("App", true, &[&Item::hide(None), &Item::quit(None)])?;
    let edit = [
        &Item::cut(None),
        &Item::copy(None),
        &Item::paste(None),
        &Item::select_all(None),
    ];
    let edit = Submenu::with_items(
        "Edit",
        true,
        &edit.map(|item| item as &dyn muda::IsMenuItem),
    )?;
    let window = Submenu::with_items(
        "Window",
        true,
        &[&Item::minimize(None), &Item::close_window(None)],
    )?;
    let menu = Menu::with_items(&[&app, &edit, &window])?;
    menu.init_for_nsapp();
    Ok(menu)
}
