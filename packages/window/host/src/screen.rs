//! The surface of the window on the graphics card.
use crate::fonts::Fonts;
use crate::painting::Painting;
use crate::tree::Tree;
use std::error::Error;
use std::sync::Arc;
use vello_common::kurbo::{Affine, Rect};
use vello_gpu::{
    RenderOptions, RenderSize, RenderTarget, RenderTargetConfig, Renderer, Resources, Scene,
    TextureBindings,
};
use winit::window::Window;

pub struct Screen {
    window: Arc<Window>,
    surface: wgpu::Surface<'static>,
    config: wgpu::SurfaceConfiguration,
    device: wgpu::Device,
    queue: wgpu::Queue,
    renderer: Renderer,
    resources: Resources,
    depth: wgpu::TextureView,
    scene: Scene,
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
    pub fn new(window: Arc<Window>) -> Result<Self, Box<dyn Error>> {
        let instance = wgpu::Instance::default();
        let surface = instance.create_surface(window.clone())?;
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
        let size = window.inner_size();
        let (wide, high) = (size.width.max(1), size.height.max(1));
        let mut config = surface
            .get_default_config(&adapter, wide, high)
            .ok_or("the graphics card cannot draw into a window")?;
        // The colors are given as they are seen
        config.format = config.format.remove_srgb_suffix();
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
            veil: 0.0,
            window,
            surface,
            config,
            device,
            queue,
            renderer,
            resources,
        })
    }
    pub fn resize(&mut self, wide: u32, high: u32) {
        (self.config.width, self.config.height) = (wide.max(1), high.max(1));
        self.surface.configure(&self.device, &self.config);
        let size = size_of(&self.config);
        self.depth = self.renderer.create_depth_texture_view(&size);
        self.scene = Scene::new(size.width, size.height);
    }
    /// `scale`: how many dots there are to a unit of the program.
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
        };
        painting.paint(Affine::scale(scale));
        let frame = match self.surface.get_current_texture() {
            wgpu::CurrentSurfaceTexture::Success(frame)
            | wgpu::CurrentSurfaceTexture::Suboptimal(frame) => frame,
            wgpu::CurrentSurfaceTexture::Occluded => return Ok(()),
            _ => {
                self.surface.configure(&self.device, &self.config);
                self.window.request_redraw();
                return Ok(());
            }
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
            &TextureBindings::new(),
            RenderOptions::default(),
        )?;
        self.queue.submit([encoder.finish()]);
        self.window.pre_present_notify();
        self.queue.present(frame);
        Ok(())
    }
}
