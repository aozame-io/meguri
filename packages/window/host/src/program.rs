//! The program that is seen in the window. It runs beside it, is told what happens line by line, and answers in lines.
use crate::talk::{Asked, Told};
use std::io::{self, BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Sender};

pub struct Program {
    child: Child,
    /// Gone when the program is to end.
    lines: Option<Sender<Vec<u8>>>,
}

/// What is run: `--app <file>`, or else what lies beside the window with `-app` after its name.
pub fn file_of(app: Option<&str>) -> io::Result<PathBuf> {
    if let Some(app) = app {
        return Ok(app.into());
    }
    let own = std::env::current_exe()?;
    let mut name = own.file_stem().unwrap_or_default().to_owned();
    name.push("-app");
    name.push(std::env::consts::EXE_SUFFIX);
    Ok(own.with_file_name(name))
}

/// A program that is not built yet is run by Bun.
fn command(file: &Path) -> Command {
    if file.extension().is_some_and(|kind| kind == "ts") {
        let mut command = Command::new("bun");
        command.arg(file);
        command
    } else {
        Command::new(file)
    }
}

impl Program {
    /// `hear` is called for each line, from another thread, and once with nothing when the program has ended.
    pub fn begin(
        file: &Path,
        language: &str,
        hear: impl Fn(Option<Vec<Asked>>) + Send + 'static,
    ) -> io::Result<Self> {
        let mut child = command(file)
            .arg(std::env::current_exe()?)
            .arg(language)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()?;
        let (Some(input), Some(output)) = (child.stdin.take(), child.stdout.take()) else {
            return Err(io::Error::other("the program cannot be talked to"));
        };
        std::thread::spawn(move || {
            let mut output = BufReader::with_capacity(1 << 16, output);
            let mut line = vec![];
            while matches!(output.read_until(b'\n', &mut line), Ok(1..)) {
                match serde_json::from_slice(&line) {
                    Ok(asked) => hear(Some(asked)),
                    Err(error) => eprintln!("window: a line cannot be read: {error}"),
                }
                line.clear();
            }
            hear(None);
        });
        let (lines, waiting) = mpsc::channel::<Vec<u8>>();
        // The window goes on when the program is slow to read
        std::thread::spawn(move || write(input, waiting));
        Ok(Self {
            child,
            lines: Some(lines),
        })
    }
    pub fn tell(&self, told: &Told) {
        let Ok(mut line) = serde_json::to_vec(told) else {
            return;
        };
        line.push(b'\n');
        if let Some(lines) = &self.lines {
            // One that has ended is not told any more
            let _ = lines.send(line);
        }
    }
}
fn write(mut input: ChildStdin, waiting: impl IntoIterator<Item = Vec<u8>>) {
    for line in waiting {
        if input.write_all(&line).is_err() {
            return;
        }
    }
}
impl Drop for Program {
    fn drop(&mut self) {
        // It has nothing more to do: all that is to be written was written before it asked to quit
        self.lines = None;
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
