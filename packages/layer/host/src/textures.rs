//! The pictures on the graphics card, which takes them only as textures.
use std::collections::HashSet;
use vello_common::TextureId;
use vello_common::paint::{ImageSource, TextureRegion};
use vello_common::pixmap::Pixmap;
use vello_gpu::TextureBindings;
use wgpu::util::{DeviceExt, TextureDataOrder};

pub struct Textures {
    device: wgpu::Device,
    queue: wgpu::Queue,
    there: HashSet<u64>,
    pub all: TextureBindings,
}

impl Textures {
    pub fn new(device: wgpu::Device, queue: wgpu::Queue) -> Self {
        Self {
            device,
            queue,
            there: HashSet::new(),
            all: TextureBindings::new(),
        }
    }
    /// `name`: the same one for the same dots.
    pub fn of(&mut self, name: u64, dots: &Pixmap) -> ImageSource {
        let id = TextureId(name);
        if self.there.insert(name) {
            let texture = self.device.create_texture_with_data(
                &self.queue,
                &wgpu::TextureDescriptor {
                    label: None,
                    size: wgpu::Extent3d {
                        width: dots.width().into(),
                        height: dots.height().into(),
                        depth_or_array_layers: 1,
                    },
                    mip_level_count: 1,
                    sample_count: 1,
                    dimension: wgpu::TextureDimension::D2,
                    format: wgpu::TextureFormat::Rgba8Unorm,
                    usage: wgpu::TextureUsages::TEXTURE_BINDING,
                    view_formats: &[],
                },
                TextureDataOrder::default(),
                dots.data_as_u8_slice(),
            );
            self.all.insert(
                id,
                texture.create_view(&wgpu::TextureViewDescriptor::default()),
            );
        }
        ImageSource::external_texture(id, TextureRegion::Full, dots.may_have_transparency())
    }
}
