//! The surface of the board on the graphics card.
use crate::board::Board;
use crate::fonts::Fonts;
use crate::painting::Painting;
use crate::textures::Textures;
use crate::tree::Tree;
use std::error::Error;
use vello_common::kurbo::{Affine, Rect};
use vello_gpu::{
    RenderOptions, RenderSize, RenderTarget, RenderTargetConfig, Renderer, Resources, Scene,
};

pub struct Screen {
    surface: wgpu::Surface<'static>,
    config: wgpu::SurfaceConfiguration,
    device: wgpu::Device,
    queue: wgpu::Queue,
    renderer: Renderer,
    resources: Resources,
    depth: wgpu::TextureView,
    scene: Scene,
    textures: Textures,
    pub veil: f32,
}

fn dots(size: u32) -> u16 {
    u16::try_from(size).unwrap_or(u16::MAX)
}
fn size_of(config: &wgpu::SurfaceConfiguration) -> RenderSize {
    RenderSize {
        width: dots(config.width),
        height: dots(config.height),
    }
}

impl Screen {
    pub fn new(board: &Board) -> Result<Self, Box<dyn Error>> {
        let instance = wgpu::Instance::default();
        let (raw_display_handle, raw_window_handle) = board.handles()?;
        let target = wgpu::SurfaceTargetUnsafe::RawHandle {
            raw_display_handle,
            raw_window_handle,
        };
        // SAFETY: the board is there until this is gone (`Drawing`)
        let surface = unsafe { instance.create_surface_unsafe(target)? };
        let adapter = instance.request_adapter(&wgpu::RequestAdapterOptions {
            compatible_surface: Some(&surface),
            ..Default::default()
        });
        let adapter = pollster::block_on(adapter)?;
        let device = adapter.request_device(&wgpu::DeviceDescriptor {
            // As large as the card allows: a window may be larger than the least that every card can do
            required_limits: wgpu::Limits::default().using_resolution(adapter.limits()),
            ..Default::default()
        });
        let (device, queue) = pollster::block_on(device)?;
        let mut config = surface
            .get_default_config(&adapter, 1, 1)
            .ok_or("the graphics card cannot draw into a window")?;
        // The colors are given as they are seen
        config.format = config.format.remove_srgb_suffix();
        // A frame that waits behind another one is seen later than the page around it
        config.desired_maximum_frame_latency = 1;
        surface.configure(&device, &config);
        let size = size_of(&config);
        let (renderer, resources) = Renderer::new(
            &device,
            &queue,
            &RenderTargetConfig {
                format: config.format,
                width: size.width,
                height: size.height,
            },
        );
        Ok(Self {
            depth: renderer.create_depth_texture_view(&size),
            scene: Scene::new(size.width, size.height),
            textures: Textures::new(device.clone(), queue.clone()),
            veil: 0.0,
            surface,
            config,
            device,
            queue,
            renderer,
            resources,
        })
    }
    pub fn fit(&mut self, wide: u32, high: u32) {
        if (self.config.width, self.config.height) == (wide, high) {
            return;
        }
        (self.config.width, self.config.height) = (wide, high);
        self.surface.configure(&self.device, &self.config);
        let size = size_of(&self.config);
        self.depth = self.renderer.create_depth_texture_view(&size);
        self.scene = Scene::new(size.width, size.height);
    }
    /// Nothing while the board cannot be seen.
    fn frame(&self) -> Option<wgpu::SurfaceTexture> {
        for _ in 0..2 {
            match self.surface.get_current_texture() {
                wgpu::CurrentSurfaceTexture::Success(frame)
                | wgpu::CurrentSurfaceTexture::Suboptimal(frame) => return Some(frame),
                wgpu::CurrentSurfaceTexture::Occluded => return None,
                // The system has taken it away, for one of another size or another card
                _ => self.surface.configure(&self.device, &self.config),
            }
        }
        None
    }
    /// `scale`: how many dots there are to a unit of the page.
    pub fn draw(&mut self, tree: &Tree, fonts: &Fonts, scale: f64) -> Result<(), Box<dyn Error>> {
        self.scene.reset();
        let sight = Rect::new(
            0.0,
            0.0,
            self.config.width.into(),
            self.config.height.into(),
        );
        let mut painting = Painting {
            tree,
            fonts,
            scene: &mut self.scene,
            resources: &mut self.resources,
            sight,
            veil: self.veil,
            textures: &mut self.textures,
        };
        painting.paint(Affine::scale(scale));
        let Some(frame) = self.frame() else {
            return Ok(());
        };
        let view = frame
            .texture
            .create_view(&wgpu::TextureViewDescriptor::default());
        let mut encoder = self
            .device
            .create_command_encoder(&wgpu::CommandEncoderDescriptor::default());
        self.renderer.render(
            &self.scene,
            &mut self.resources,
            &mut encoder,
            RenderTarget {
                view: &view,
                depth_view: Some(&self.depth),
            },
            &self.textures.all,
            RenderOptions::default(),
        )?;
        self.queue.submit([encoder.finish()]);
        self.queue.present(frame);
        Ok(())
    }
}
