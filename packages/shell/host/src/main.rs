//! A window for a web app that is already built. Beside this program lie `page/`, with the app, and `page.js`, with what is added
//! to it (`src/page.ts`). `<this> [file…]` opens the app, with each file in a window of its own.
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]
mod asked;
mod files;
#[cfg(feature = "layer")]
mod layer;
mod page;
mod system;
mod window;

use page::Page;
use serde::Deserialize;
use std::error::Error;
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Arc;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use window::{App, News};

/// What the window has from the manifest of the web app: there are no settings besides.
#[derive(Deserialize)]
struct Manifest {
    name: String,
}

fn run() -> Result<(), Box<dyn Error>> {
    let own = std::env::current_exe()?.canonicalize()?;
    let beside = own.parent().ok_or("the program lies nowhere")?;
    let page = Page::new(beside.join("page"));
    let manifest: Manifest = serde_json::from_str(&page.text("manifest.webmanifest")?)?;
    let added = std::fs::read_to_string(beside.join("page.js"))?;
    let paths: Vec<PathBuf> = std::env::args_os()
        .skip(1)
        .map(|path| std::path::absolute(&path).unwrap_or_else(|_| path.into()))
        .collect();

    let events = EventLoopBuilder::<News>::with_user_event().build();
    let mut app = App::new(manifest.name, Arc::new(page), added, events.create_proxy())?;
    #[cfg(target_os = "macos")]
    let _menu = window::menu()?;
    if paths.is_empty() {
        app.open(&events, None)?;
    }
    for path in paths {
        app.open(&events, Some(path))?;
    }
    events.run(move |event, target, flow| {
        *flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(news) => app.hear(news),
            Event::WindowEvent {
                window_id,
                event: WindowEvent::CloseRequested,
                ..
            } => app.ask_to_close(window_id),
            // A Mac tells of the files that are opened with the app this way
            Event::Opened { urls } => {
                for path in urls.iter().filter_map(|url| url.to_file_path().ok()) {
                    if let Err(error) = app.open(target, Some(path)) {
                        eprintln!("shell: {error}");
                    }
                }
            }
            _ => {}
        }
        if app.is_done() {
            *flow = ControlFlow::Exit;
        }
    })
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("shell: {error}");
            ExitCode::FAILURE
        }
    }
}
