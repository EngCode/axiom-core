/*======> Reference By Comment <======
 * ===> 01 - Tool Contract
 * ===> 02 - Colour Tools
 * ===> 03 - Image Processing
 */

use std::{collections::BTreeMap, io::Cursor, sync::Mutex};

use base64::{engine::general_purpose::STANDARD, Engine};
use image::{codecs::jpeg::JpegEncoder, DynamicImage, ImageFormat, ImageReader, Limits};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::data::agent_api::ApiResult;

//=====> Tool Contract <=====//

const IMAGE_BYTES: usize = 8 * 1024 * 1024;
const MAX_EDGE: u32 = 4096;
const MAX_PIXELS: u64 = 8_000_000;
static IMAGE_WORK: Mutex<()> = Mutex::new(());

const TOOLS: [(&str, &str, bool); 5] = [
    ("resize", "Resize", true),
    ("convert", "Convert", true),
    ("tint", "Tint", true),
    ("palette", "Palette", true),
    ("contrast", "Contrast", false),
];

pub fn catalog() -> Value {
    let tools: Vec<_> = TOOLS.iter().map(|(id, name, requires_image)| {
        json!({"id": id, "name": name, "requiresImage": requires_image})
    }).collect();
    json!({"tools": tools, "maxImageBytes": IMAGE_BYTES, "maxEdge": MAX_EDGE, "maxPixels": MAX_PIXELS})
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ContrastInput {
    foreground: String,
    background: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ImageInput {
    image_base64: String,
    width: Option<u32>,
    height: Option<u32>,
    format: Option<String>,
    quality: Option<u8>,
    color: Option<String>,
    intensity: Option<u8>,
}

pub fn run(id: &str, body: &str) -> ApiResult<Value> {
    if id == "contrast" {
        let input: ContrastInput = serde_json::from_str(body).map_err(invalid_payload)?;
        let foreground = rgb(&input.foreground)?;
        let background = rgb(&input.background)?;
        let ratio = contrast(foreground, background);
        let aa = ratio >= 4.5;
        let aaa = ratio >= 7.0;
        let aa_large = ratio >= 3.0;
        let label = if aaa {
            "AAA"
        } else if aa {
            "AA"
        } else if aa_large {
            "AA Large"
        } else {
            "Fail"
        };
        let readable = if contrast([255; 3], background) >= contrast([0; 3], background) {
            "#ffffff"
        } else {
            "#000000"
        };
        return Ok(
            json!({"ratio": ratio, "aa": aa, "aaa": aaa, "aaLarge": aa_large, "label": label, "readableOn": readable}),
        );
    }
    if !TOOLS.iter().any(|(name, _, _)| *name == id) {
        return Err((404, "Tool not found".into()));
    }
    let _job = IMAGE_WORK
        .try_lock()
        .map_err(|_| (503, "An image tool is already running".into()))?;
    let input: ImageInput = serde_json::from_str(body).map_err(invalid_payload)?;
    let image = decode_image(&input.image_base64)?;
    let (image, format) = match id {
        "palette" => return Ok(json!({"palette": palette(&image)})),
        "resize" => (resize(&image, input.width, input.height)?, ImageFormat::Png),
        "convert" => (image, format(input.format.as_deref().unwrap_or("png"))?),
        "tint" => {
            let color = rgb(input.color.as_deref().unwrap_or("#8b86ff"))?;
            let intensity = input.intensity.unwrap_or(50);
            if intensity > 100 {
                return Err((400, "Intensity must be between 0 and 100".into()));
            }
            (tint(image, color, intensity), ImageFormat::Png)
        }
        _ => return Err((404, "Tool not found".into())),
    };
    let quality = input.quality.unwrap_or(90);
    if !(1..=100).contains(&quality) {
        return Err((400, "Quality must be between 1 and 100".into()));
    }
    encode_image(image, format, quality)
}

fn invalid_payload(_: serde_json::Error) -> (u16, String) {
    (400, "Invalid tool request fields".into())
}

//=====> Colour Tools <=====//

fn rgb(value: &str) -> ApiResult<[u8; 3]> {
    let value = value.trim();
    let raw = value.strip_prefix('#').unwrap_or(value);
    if !matches!(raw.len(), 3 | 6) || !raw.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err((400, "Use a three- or six-digit hex color".into()));
    }
    let mut result = [0; 3];
    for (index, channel) in result.iter_mut().enumerate() {
        *channel = if raw.len() == 3 {
            u8::from_str_radix(&raw[index..index + 1], 16).unwrap_or_default() * 17
        } else {
            u8::from_str_radix(&raw[index * 2..index * 2 + 2], 16).unwrap_or_default()
        };
    }
    Ok(result)
}

fn contrast(foreground: [u8; 3], background: [u8; 3]) -> f64 {
    let luminance = |rgb: [u8; 3]| {
        let [r, g, b] = rgb.map(|value| {
            let unit = f64::from(value) / 255.0;
            if unit <= 0.04045 {
                unit / 12.92
            } else {
                ((unit + 0.055) / 1.055).powf(2.4)
            }
        });
        0.2126 * r + 0.7152 * g + 0.0722 * b
    };
    let a = luminance(foreground);
    let b = luminance(background);
    (a.max(b) + 0.05) / (a.min(b) + 0.05)
}

//=====> Image Processing <=====//

fn check_dimensions(width: u32, height: u32) -> ApiResult<()> {
    if width == 0
        || height == 0
        || width > MAX_EDGE
        || height > MAX_EDGE
        || u64::from(width) * u64::from(height) > MAX_PIXELS
    {
        return Err((
            413,
            "Image must fit within 4096 pixels per edge and 8 megapixels".into(),
        ));
    }
    Ok(())
}

fn decode_image(encoded: &str) -> ApiResult<DynamicImage> {
    if encoded.len() > IMAGE_BYTES.div_ceil(3) * 4 {
        return Err((413, "Image exceeds 8 MiB".into()));
    }
    let bytes = STANDARD
        .decode(encoded)
        .map_err(|_| (400, "Image must be standard Base64".into()))?;
    if bytes.len() > IMAGE_BYTES {
        return Err((413, "Image exceeds 8 MiB".into()));
    }
    let format = image::guess_format(&bytes).map_err(|_| (400, "Use PNG, JPEG or WebP".into()))?;
    if !matches!(
        format,
        ImageFormat::Png | ImageFormat::Jpeg | ImageFormat::WebP
    ) {
        return Err((400, "Use PNG, JPEG or WebP".into()));
    }
    let (width, height) = ImageReader::with_format(Cursor::new(&bytes), format)
        .into_dimensions()
        .map_err(|_| (400, "Could not read image dimensions".into()))?;
    check_dimensions(width, height)?;
    let mut reader = ImageReader::with_format(Cursor::new(bytes), format);
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_EDGE);
    limits.max_image_height = Some(MAX_EDGE);
    limits.max_alloc = Some(96 * 1024 * 1024);
    reader.limits(limits);
    reader
        .decode()
        .map_err(|_| (400, "Could not decode the image".into()))
}

fn resize(
    image: &DynamicImage,
    width: Option<u32>,
    height: Option<u32>,
) -> ApiResult<DynamicImage> {
    if width.is_none() && height.is_none() {
        return Err((400, "Set width or height".into()));
    }
    let infer = |wanted: u32, source: u32, other: u32| {
        (f64::from(wanted) * f64::from(other) / f64::from(source))
            .round()
            .max(1.0) as u32
    };
    let width = width.unwrap_or_else(|| infer(height.unwrap_or(0), image.height(), image.width()));
    let height = height.unwrap_or_else(|| infer(width, image.width(), image.height()));
    check_dimensions(width, height)?;
    Ok(image.resize_exact(width, height, image::imageops::FilterType::Triangle))
}

fn format(value: &str) -> ApiResult<ImageFormat> {
    match value.to_ascii_lowercase().as_str() {
        "png" => Ok(ImageFormat::Png),
        "jpeg" | "jpg" => Ok(ImageFormat::Jpeg),
        "webp" => Ok(ImageFormat::WebP),
        _ => Err((400, "Output format must be png, jpeg or webp".into())),
    }
}

fn encode_image(image: DynamicImage, format: ImageFormat, quality: u8) -> ApiResult<Value> {
    let mut output = Cursor::new(Vec::new());
    let result = if format == ImageFormat::Jpeg {
        JpegEncoder::new_with_quality(&mut output, quality).encode_image(&image.to_rgb8())
    } else if format == ImageFormat::WebP {
        DynamicImage::ImageRgba8(image.to_rgba8()).write_to(&mut output, format)
    } else {
        image.write_to(&mut output, format)
    };
    result.map_err(|_| (500, "Could not encode the output image".into()))?;
    if output.get_ref().len() > 16 * 1024 * 1024 {
        return Err((
            413,
            "Encoded output exceeds 16 MiB. Use smaller dimensions or JPEG.".into(),
        ));
    }
    Ok(
        json!({"imageBase64": STANDARD.encode(output.into_inner()), "mimeType": format.to_mime_type(),
        "width": image.width(), "height": image.height()}),
    )
}

fn palette(image: &DynamicImage) -> Vec<String> {
    let resized = if image.width() <= 96 && image.height() <= 96 {
        image.to_rgba8()
    } else {
        image
            .resize(96, 96, image::imageops::FilterType::Triangle)
            .into_rgba8()
    };
    let mut colors = BTreeMap::new();
    for (index, &image::Rgba([r, g, b, a])) in resized.pixels().step_by(4).enumerate() {
        if a >= 128 {
            let (count, _) = colors
                .entry([r & 0xf0, g & 0xf0, b & 0xf0])
                .or_insert((0, index));
            *count += 1;
        }
    }
    let mut sorted: Vec<_> = colors.into_iter().collect();
    sorted.sort_by_key(|(_, (count, first))| (std::cmp::Reverse(*count), *first));
    sorted
        .into_iter()
        .take(10)
        .map(|([r, g, b], _)| format!("#{r:02x}{g:02x}{b:02x}"))
        .collect()
}

fn tint(image: DynamicImage, color: [u8; 3], intensity: u8) -> DynamicImage {
    let mut rgba = image.into_rgba8();
    let alpha = f64::from(intensity) / 100.0;
    let color = color.map(f64::from);
    let lum = |rgb: [f64; 3]| 0.30 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
    for pixel in rgba.pixels_mut() {
        let base = [pixel[0], pixel[1], pixel[2]].map(f64::from);
        let light = lum(base);
        let mut blended = color.map(|v| v + light - lum(color));
        let minimum = blended.iter().copied().fold(f64::INFINITY, f64::min);
        let maximum = blended.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        if minimum < 0.0 {
            blended = blended.map(|v| light + (v - light) * light / (light - minimum));
        }
        if maximum > 255.0 {
            let peak = blended.iter().copied().fold(0.0, f64::max);
            if peak > 255.0 {
                blended = blended.map(|v| light + (v - light) * (255.0 - light) / (peak - light));
            }
        }
        for channel in 0..3 {
            pixel[channel] =
                (base[channel] * (1.0 - alpha) + blended[channel] * alpha).round() as u8;
        }
    }
    DynamicImage::ImageRgba8(rgba)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_tools_produce_valid_results_and_reject_invalid_inputs() {
        let contrast = run("contrast", r##"{"foreground":"000","background":"#fff"}"##).unwrap();
        assert_eq!(contrast["ratio"], 21.0);
        assert_eq!(contrast["aaa"], true);
        assert_eq!(
            run(
                "contrast",
                r#"{"foreground":"bad color","background":"fff"}"#
            )
            .unwrap_err()
            .0,
            400
        );

        let fixture = DynamicImage::ImageRgba8(image::RgbaImage::from_pixel(
            4,
            2,
            image::Rgba([255, 0, 0, 255]),
        ));
        let source = encode_image(fixture, ImageFormat::Png, 90).unwrap()["imageBase64"].clone();
        let output = run(
            "resize",
            &json!({"imageBase64":source,"width":8}).to_string(),
        )
        .unwrap();
        assert_eq!(output["width"], 8);
        assert_eq!(output["height"], 4);
        let rejected = run(
            "resize",
            &json!({"imageBase64":source,"width":4096,"height":4096}).to_string(),
        );
        assert_eq!(rejected.unwrap_err().0, 413);
        assert_eq!(
            run("palette", &json!({"imageBase64":source}).to_string()).unwrap()["palette"],
            json!(["#f00000"])
        );

        let tint = run(
            "tint",
            &json!({"imageBase64":source,"color":"00f","intensity":100}).to_string(),
        )
        .unwrap();
        assert_ne!(tint["imageBase64"], source);
        for (format, mime) in [
            ("jpeg", "image/jpeg"),
            ("webp", "image/webp"),
            ("png", "image/png"),
        ] {
            let result = run(
                "convert",
                &json!({"imageBase64":source,"format":format,"quality":80}).to_string(),
            )
            .unwrap();
            assert_eq!(result["mimeType"], mime);
            let decoded = decode_image(result["imageBase64"].as_str().unwrap()).unwrap();
            assert_eq!((decoded.width(), decoded.height()), (4, 2));
        }
    }
}
