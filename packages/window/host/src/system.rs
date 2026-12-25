//! What the system does for the program: choosing a file, asking, the clipboard and the browser.
use crate::talk::{FileKind, Question, Told};
use rfd::{AsyncFileDialog, AsyncMessageDialog, MessageButtons, MessageDialogResult, MessageLevel};
use std::future::Future;
use std::process::{Command, Stdio};
use winit::window::Window;

/// Waits for the answer beside the window, which goes on being drawn.
fn wait(answer: impl Future<Output = Told> + Send + 'static, tell: impl Fn(Told) + Send + 'static) {
    std::thread::spawn(move || tell(pollster::block_on(answer)));
}

pub fn choose(
    window: &Window,
    saves: bool,
    name: &str,
    kinds: &[FileKind],
    tell: impl Fn(Told) + Send + 'static,
) {
    let mut dialog = AsyncFileDialog::new().set_parent(window);
    for kind in kinds {
        dialog = dialog.add_filter(&kind.name, &kind.extensions);
    }
    if !name.is_empty() {
        dialog = dialog.set_file_name(name);
    }
    // Each is begun here, as a Mac shows them from the first thread only
    let chosen = |file: Option<rfd::FileHandle>| Told::Chosen {
        path: file.map(|file| file.path().to_string_lossy().into_owned()),
    };
    if saves {
        let file = dialog.save_file();
        wait(async move { chosen(file.await) }, tell);
    } else {
        let file = dialog.pick_file();
        wait(async move { chosen(file.await) }, tell);
    }
}
pub fn ask(window: &Window, question: &Question, tell: impl Fn(Told) + Send + 'static) {
    let Question {
        title,
        text,
        yes,
        no,
    } = question;
    let answer = AsyncMessageDialog::new()
        .set_parent(window)
        .set_level(MessageLevel::Warning)
        .set_title(title)
        .set_description(text)
        .set_buttons(MessageButtons::OkCancelCustom(yes.clone(), no.clone()))
        .show();
    let yes = yes.clone();
    let is_yes = move |answer| match answer {
        MessageDialogResult::Ok | MessageDialogResult::Yes => true,
        MessageDialogResult::Custom(said) => said == yes,
        _ => false,
    };
    wait(
        async move {
            Told::Answer {
                yes: is_yes(answer.await),
            }
        },
        tell,
    );
}
pub fn warn(window: &Window, title: &str, text: &str) {
    let shown = AsyncMessageDialog::new()
        .set_parent(window)
        .set_level(MessageLevel::Error)
        .set_title(title)
        .set_description(text)
        .show();
    std::thread::spawn(move || pollster::block_on(shown));
}

/// Only what a browser opens: another address could begin a program.
fn is_safe(address: &str) -> bool {
    let kinds = ["http://", "https://", "mailto:"];
    kinds.iter().any(|kind| {
        address
            .get(..kind.len())
            .is_some_and(|start| start.eq_ignore_ascii_case(kind))
    })
}
pub fn visit(address: &str) {
    if !is_safe(address) {
        return;
    }
    let mut command = if cfg!(target_os = "macos") {
        Command::new("open")
    } else if cfg!(windows) {
        let mut command = Command::new("rundll32");
        command.arg("url.dll,FileProtocolHandler");
        command
    } else {
        Command::new("xdg-open")
    };
    let begun = command
        .arg(address)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .spawn();
    if let Ok(mut child) = begun {
        std::thread::spawn(move || child.wait());
    }
}

#[cfg(test)]
mod tests {
    use super::is_safe;

    #[test]
    fn only_addresses_of_a_browser_are_opened() {
        assert!(is_safe("https://example.com") && is_safe("MAILTO:a@example.com"));
        assert!(!is_safe("file:///etc/passwd") && !is_safe("calc.exe") && !is_safe("あ"));
    }
}
