//! A window whose content another program says. `<this> [--app <program>] [file]` begins the program and the window, and
//! `<this> --letters <font> <language>` answers the program how far each letter goes.
#![expect(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "sizes on a screen are small, and the graphics card takes smaller numbers than the page"
)]
mod app;
mod fonts;
mod hitting;
mod keys;
mod layers;
mod look;
mod made;
mod painting;
mod pictures;
mod program;
mod screen;
mod sheet;
mod system;
mod talk;
mod text;
mod tree;
mod values;
mod web;

use app::{App, News, Side};
use std::error::Error;
use std::process::ExitCode;
use winit::event_loop::EventLoop;

fn run(mut arguments: impl Iterator<Item = String>) -> Result<bool, Box<dyn Error>> {
    let language = sys_locale::get_locale().unwrap_or_else(|| "en".into());
    let (mut app, mut file, mut page, mut is_below) = (None, None, None, false);
    while let Some(argument) = arguments.next() {
        match argument.as_str() {
            "--letters" => {
                let face = serde_json::from_str(&arguments.next().unwrap_or_default())?;
                let widths = fonts::widths(face, &arguments.next().unwrap_or(language));
                println!("{}", serde_json::to_string(&widths)?);
                return Ok(true);
            }
            "--page" => page = arguments.next(),
            "--below" => is_below = true,
            "--app" => app = arguments.next(),
            _ => file = Some(argument),
        }
    }
    if page.is_some() {
        web::prepare()?;
    }
    let events = EventLoop::<News>::with_user_event().build()?;
    let news = events.create_proxy();
    // The program may stand in another folder than the file is said from
    let file = file.map(|file| {
        let whole = std::path::absolute(&file);
        whole.map_or(file, |path| path.to_string_lossy().into_owned())
    });
    if let Some(folder) = page {
        let page = Box::new(web::Page::new(
            folder.into(),
            file.map(Into::into),
            is_below,
        ));
        let mut app = App::new(Side::Page(page), news, &language, None);
        events.run_app(&mut app)?;
        return Ok(!app.is_failed());
    }
    let hear = events.create_proxy();
    let path = program::file_of(app.as_deref())?;
    let program = program::Program::begin(&path, &language, move |asked| {
        // A window that has ended hears nothing
        drop(hear.send_event(News::Asked(asked)));
    })
    .map_err(|error| format!("{} cannot be run: {error}", path.display()))?;
    let mut app = App::new(Side::Program(program), news, &language, file);
    events.run_app(&mut app)?;
    Ok(!app.is_failed())
}

fn main() -> ExitCode {
    match run(std::env::args().skip(1)) {
        Ok(true) => ExitCode::SUCCESS,
        Ok(false) => ExitCode::FAILURE,
        Err(error) => {
            eprintln!("window: {error}");
            ExitCode::FAILURE
        }
    }
}
