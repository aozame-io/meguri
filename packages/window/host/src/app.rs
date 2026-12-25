//! What happens in the window goes to the program, and what the program says is seen in the window.
use crate::fonts::Fonts;
use crate::hitting::{cursor_over, hit};
use crate::keys;
use crate::made::Maker;
use crate::pictures::Pictures;
use crate::program::Program;
use crate::screen::Screen;
use crate::system;
use crate::talk::{Asked, Held, Press, Spot, Told};
use crate::tree::Tree;
use crate::web::Page;
use arboard::Clipboard;
use std::sync::Arc;
use std::time::{Duration, Instant};
use vello_common::kurbo::{Point, Rect};
use winit::application::ApplicationHandler;
use winit::dpi::{LogicalSize, PhysicalPosition};
use winit::event::{ElementState, MouseButton, MouseScrollDelta, WindowEvent};
use winit::event_loop::{ActiveEventLoop, EventLoopProxy};
use winit::window::{Theme, Window, WindowId};

/// What comes from another thread.
pub enum News {
    /// Nothing when the program has ended.
    Asked(Option<Vec<Asked>>),
    /// The system has an answer for the program.
    Told(Told),
}

/// How soon and how near the second press of a double click comes.
const TWICE: (Duration, f64) = (Duration::from_millis(500), 4.0);
/// How far one step of a wheel goes.
const STEP: f64 = 50.0;

/// Who says what is seen: a program beside the window, or a page in it.
pub enum Side {
    Program(Program),
    Page(Box<Page>),
}
impl Side {
    fn tell(&self, told: &Told) {
        match self {
            Self::Program(program) => program.tell(told),
            Self::Page(page) => page.tell(told),
        }
    }
}

struct Shown {
    window: Arc<Window>,
    screen: Screen,
}
pub struct App {
    program: Side,
    news: EventLoopProxy<News>,
    tree: Tree,
    fonts: Fonts,
    maker: Maker,
    shown: Option<Shown>,
    clipboard: Option<Clipboard>,
    /// A file to open when the window is there.
    file: Option<String>,
    held: Held,
    pointer: Point,
    button: Option<u8>,
    pressed: Option<(Instant, Point, u8)>,
    clicks: u8,
    /// What the program was told and has not dealt with yet.
    waiting: u32,
    /// The last place of the pointer, or how far the wheel has gone, which waits until the program is ready for it.
    next: Option<Told>,
    is_failed: bool,
    /// Whether each frame is told of, for measuring.
    is_traced: bool,
}

impl App {
    pub fn new(
        program: Side,
        news: EventLoopProxy<News>,
        language: &str,
        file: Option<String>,
    ) -> Self {
        Self {
            program,
            news,
            tree: Tree::default(),
            fonts: Fonts::new(language),
            maker: Maker {
                pictures: Pictures::default(),
                room: Rect::ZERO,
            },
            shown: None,
            clipboard: None,
            file,
            held: Held::default(),
            pointer: Point::ZERO,
            button: None,
            pressed: None,
            clicks: 1,
            waiting: 0,
            next: None,
            is_failed: false,
            is_traced: std::env::var_os("WINDOW_TRACE").is_some(),
        }
    }
    /// Whether it ended with something to be told of.
    pub fn is_failed(&self) -> bool {
        self.is_failed
    }
    fn tell(&mut self, told: &Told) {
        if let Some(next) = self.next.take() {
            self.waiting += 1;
            self.program.tell(&next);
        }
        self.waiting += 1;
        self.program.tell(told);
    }
    /// Tells it when the program is ready. A pointer moves more often than a large drawing can follow.
    fn tell_soon(&mut self, told: Told) {
        let told = match (self.next.take(), told) {
            (
                Some(Told::Wheel {
                    spot,
                    dx: across,
                    dy: down,
                }),
                Told::Wheel { spot: now, dx, dy },
            ) if spot.held == now.held => Told::Wheel {
                spot: now,
                dx: dx + across,
                dy: dy + down,
            },
            (Some(Told::Wheel { spot, dx, dy }), told) => {
                self.tell(&Told::Wheel { spot, dx, dy });
                told
            }
            (_, told) => told,
        };
        self.next = Some(told);
        self.go_on();
    }
    fn go_on(&mut self) {
        if self.waiting == 0
            && let Some(next) = self.next.take()
        {
            self.tell(&next);
        }
    }
    fn spot(&mut self) -> Spot {
        self.tree.settle(&mut self.fonts, &mut self.maker);
        Spot {
            x: self.pointer.x,
            y: self.pointer.y,
            on: hit(&self.tree, self.pointer),
            held: self.held,
        }
    }
    fn press(&mut self, button: u8) -> Press {
        Press {
            spot: self.spot(),
            button,
            clicks: self.clicks,
        }
    }
    fn hear(&mut self, asked: Vec<Asked>, events: &ActiveEventLoop) {
        let mut is_changed = false;
        for mut one in asked {
            if self.tree.hear(&mut one) {
                is_changed = true;
            } else {
                self.act(one, events);
            }
        }
        if is_changed && let Some(shown) = &self.shown {
            shown.window.request_redraw();
        }
        self.go_on();
    }
    fn act(&mut self, asked: Asked, events: &ActiveEventLoop) {
        let news = self.news.clone();
        // A window that has ended needs no answer
        let tell = move |told| drop(news.send_event(News::Told(told)));
        match asked {
            Asked::Done => self.waiting = self.waiting.saturating_sub(1),
            Asked::Quit => events.exit(),
            Asked::Place(_) | Asked::Over(_) | Asked::Veil(_) => self.laid(asked),
            Asked::Pointer(kind, button, [x, y, dx, dy], held) => {
                self.held = held;
                self.pointer = Point::new(x, y);
                let button = match button {
                    1 => MouseButton::Middle,
                    2 => MouseButton::Right,
                    _ => MouseButton::Left,
                };
                match kind.as_str() {
                    "down" => self.clicked(ElementState::Pressed, button),
                    "up" => self.clicked(ElementState::Released, button),
                    "wheel" => {
                        let spot = self.spot();
                        self.tell_soon(Told::Wheel { spot, dx, dy });
                    }
                    _ => {
                        let press = self.press(self.button.unwrap_or(0));
                        self.tell_soon(Told::Move(press));
                    }
                }
            }
            Asked::Save(text) => {
                if let Side::Page(page) = &self.program {
                    let yes = page.save(&text);
                    self.tell(&Told::Saved { yes });
                }
            }
            Asked::Visit(address) => system::visit(&address),
            Asked::Copy(text) => {
                if let Some(clipboard) = self.clipboard()
                    && let Err(error) = clipboard.set_text(text)
                {
                    eprintln!("window: the text cannot be copied: {error}");
                }
            }
            Asked::Paste => {
                let text = self.clipboard().and_then(|board| board.get_text().ok());
                if let Some(text) = text {
                    self.tell(&Told::Paste { text });
                }
            }
            other => {
                let Some(Shown { window, .. }) = &self.shown else {
                    return;
                };
                let window = match &self.program {
                    Side::Page(page) => page.window().unwrap_or(window),
                    Side::Program(_) => window,
                };
                match other {
                    Asked::Title(name) => window.set_title(&name),
                    Asked::Choose { saves, name, kinds } => {
                        system::choose(window, saves, &name, &kinds, tell);
                    }
                    Asked::Ask(question) => system::ask(window, &question, tell),
                    Asked::Warn { title, text } => system::warn(window, &title, &text),
                    _ => {}
                }
            }
        }
    }
    /// The page has moved the drawing, or something over it.
    fn laid(&mut self, asked: Asked) {
        let (Side::Page(page), Some(Shown { window, screen })) =
            (&mut self.program, &mut self.shown)
        else {
            return;
        };
        match asked {
            Asked::Place([left, top, width, height]) => {
                let scale = window.scale_factor();
                let dots = |size: f64| (size * scale).round().max(1.0) as u32;
                let is_new = page.put(window, [left, top, width, height]);
                if is_new {
                    screen.resize(dots(width), dots(height));
                    self.maker.room = Rect::new(0.0, 0.0, width, height);
                    self.tree.forget_all();
                }
            }
            Asked::Over(over) => page.cut(over),
            Asked::Veil(veil) => screen.veil = veil,
            _ => {}
        }
        window.request_redraw();
    }
    fn clipboard(&mut self) -> Option<&mut Clipboard> {
        if self.clipboard.is_none() {
            self.clipboard = Clipboard::new().ok();
        }
        self.clipboard.as_mut()
    }
    fn resized(&mut self) {
        let Some(Shown { window, .. }) = &self.shown else {
            return;
        };
        let size: LogicalSize<f64> = window.inner_size().to_logical(window.scale_factor());
        self.maker.room = Rect::new(0.0, 0.0, size.width, size.height);
        // A part may be as large as the window
        self.tree.forget_all();
        window.request_redraw();
        self.tell(&Told::Size {
            width: size.width,
            height: size.height,
        });
    }
    fn draw(&mut self) {
        let began = Instant::now();
        self.tree.settle(&mut self.fonts, &mut self.maker);
        let on = hit(&self.tree, self.pointer);
        let Some(Shown { window, screen }) = &mut self.shown else {
            return;
        };
        window.set_cursor(keys::pointer(cursor_over(&self.tree, on)));
        if let Err(error) = screen.draw(&self.tree, &self.fonts, window.scale_factor()) {
            eprintln!("window: a frame cannot be drawn: {error}");
        }
        if let Side::Page(page) = &mut self.program {
            page.settle();
        }
        if self.is_traced {
            let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH);
            let spent = began.elapsed().as_secs_f64() * 1000.0;
            eprintln!(
                "frame {:.2} {spent:.2}",
                now.unwrap_or_default().as_secs_f64() * 1000.0
            );
        }
    }
    fn moved(&mut self, to: PhysicalPosition<f64>) {
        let Some(Shown { window, .. }) = &self.shown else {
            return;
        };
        let to = to.to_logical::<f64>(window.scale_factor());
        self.pointer = Point::new(to.x, to.y);
        let press = self.press(self.button.unwrap_or(0));
        if let Some(Shown { window, .. }) = &self.shown {
            window.set_cursor(keys::pointer(cursor_over(&self.tree, press.spot.on)));
        }
        self.tell_soon(Told::Move(press));
    }
    fn clicked(&mut self, state: ElementState, button: MouseButton) {
        let button = match button {
            MouseButton::Left => 0,
            MouseButton::Middle => 1,
            MouseButton::Right => 2,
            _ => return,
        };
        if state == ElementState::Released {
            self.button = None;
            let press = self.press(button);
            self.tell(&Told::Up(press));
            return;
        }
        let now = Instant::now();
        let is_twice = self.clicks == 1
            && self.pressed.is_some_and(|(then, at, before)| {
                let (soon, near) = TWICE;
                before == button && now - then < soon && at.distance(self.pointer) < near
            });
        self.clicks = if is_twice { 2 } else { 1 };
        self.pressed = Some((now, self.pointer, button));
        self.button = Some(button);
        let press = self.press(button);
        self.tell(&Told::Down(press));
    }
    fn wheeled(&mut self, by: MouseScrollDelta) {
        let scale = self
            .shown
            .as_ref()
            .map_or(1.0, |shown| shown.window.scale_factor());
        // A browser counts how far the page goes, and the system how far the fingers go
        let (dx, dy) = match by {
            MouseScrollDelta::LineDelta(x, y) => (-f64::from(x) * STEP, -f64::from(y) * STEP),
            MouseScrollDelta::PixelDelta(by) => (-by.x / scale, -by.y / scale),
        };
        let spot = self.spot();
        self.tell_soon(Told::Wheel { spot, dx, dy });
    }
}

impl ApplicationHandler<News> for App {
    fn resumed(&mut self, events: &ActiveEventLoop) {
        if self.shown.is_some() {
            return;
        }
        let window = Window::default_attributes()
            .with_title("")
            .with_inner_size(LogicalSize::new(1280, 800));
        let made = match &mut self.program {
            Side::Program(_) => events.create_window(window).map_err(Into::into),
            Side::Page(page) => page.begin(events, window),
        };
        let shown = made.and_then(|window| {
            let window = Arc::new(window);
            let screen = Screen::new(window.clone())?;
            Ok::<_, Box<dyn std::error::Error>>(Shown { window, screen })
        });
        match shown {
            Ok(shown) => {
                self.tree
                    .set_dark(shown.window.theme() == Some(Theme::Dark));
                self.shown = Some(shown);
            }
            Err(error) => {
                eprintln!("window: there is no window: {error}");
                self.is_failed = true;
                events.exit();
                return;
            }
        }
        // The page says itself how large the drawing is
        if matches!(self.program, Side::Program(_)) {
            self.resized();
        }
        if let Some(path) = self.file.take() {
            self.tell(&Told::Open { path });
        }
    }
    fn user_event(&mut self, events: &ActiveEventLoop, news: News) {
        match news {
            News::Asked(Some(asked)) => self.hear(asked, events),
            News::Asked(None) => {
                if !events.exiting() {
                    eprintln!("window: the program has ended");
                    self.is_failed = true;
                    events.exit();
                }
            }
            News::Told(told) => self.tell(&told),
        }
    }
    fn about_to_wait(&mut self, events: &ActiveEventLoop) {
        let Side::Page(page) = &self.program else {
            return;
        };
        for asked in page.turn(events) {
            self.hear(asked, events);
        }
    }
    fn window_event(&mut self, events: &ActiveEventLoop, id: WindowId, event: WindowEvent) {
        if let Side::Page(page) = &self.program {
            if page.window().is_some_and(|window| window.id() == id) {
                match event {
                    WindowEvent::CloseRequested => events.exit(),
                    WindowEvent::Resized(size) => page.resized(size),
                    WindowEvent::Focused(true) => page.focus(),
                    WindowEvent::ModifiersChanged(now) => self.held = keys::held(now.state()),
                    _ => {}
                }
                return;
            }
            match event {
                // The page says how large the drawing is
                WindowEvent::Resized(_) | WindowEvent::Focused(_) => return,
                // The keys stay with the page, where letters are typed
                WindowEvent::MouseInput { .. } => page.focus(),
                WindowEvent::KeyboardInput { .. } => {
                    eprintln!("window: a key came to the drawing");
                    return;
                }
                _ => {}
            }
        }
        match event {
            WindowEvent::CloseRequested => self.tell(&Told::Close),
            WindowEvent::RedrawRequested => self.draw(),
            WindowEvent::Resized(size) => {
                if let Some(shown) = &mut self.shown {
                    shown.screen.resize(size.width, size.height);
                }
                self.resized();
            }
            WindowEvent::ScaleFactorChanged { .. } => self.resized(),
            WindowEvent::ThemeChanged(theme) => {
                self.tree.set_dark(theme == Theme::Dark);
                if let Some(shown) = &self.shown {
                    shown.window.request_redraw();
                }
            }
            WindowEvent::DroppedFile(path) => self.tell(&Told::Open {
                path: path.to_string_lossy().into_owned(),
            }),
            WindowEvent::Focused(false) => self.tell(&Told::Blur),
            WindowEvent::ModifiersChanged(now) => self.held = keys::held(now.state()),
            WindowEvent::CursorMoved { position, .. } => self.moved(position),
            WindowEvent::CursorLeft { .. } if self.button.is_none() => self.tell(&Told::Leave),
            WindowEvent::MouseInput { state, button, .. } => self.clicked(state, button),
            WindowEvent::MouseWheel { delta, .. } => self.wheeled(delta),
            WindowEvent::KeyboardInput {
                event,
                is_synthetic: false,
                ..
            } => {
                let Some((key, code)) = keys::names(&event) else {
                    return;
                };
                let held = self.held;
                let is_down = event.state == ElementState::Pressed;
                self.tell(&if is_down {
                    Told::Key { key, code, held }
                } else {
                    Told::KeyUp { key, code, held }
                });
            }
            _ => {}
        }
    }
}
