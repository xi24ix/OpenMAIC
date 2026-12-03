#### AI-Generated Images (`gen_img_*`)

If the scene outline includes image entries in `mediaGenerations`, you may use those generated image placeholders:

- `src` is the generated image ID copied exactly as the assigned media list gives it (it starts with `gen_img_`, for example `"gen_img_V1StGXR8"`). Never renumber it, and never use a source image `img_N` ID for a generated image
- These placeholders will be replaced with actual generated images after slide creation
- Use the same positioning rules as source images
- Default aspect ratio for generated images: 16:9 (width:height = 16:9)
- For generated images, calculate `height = width / 1.778` unless a different ratio is specified
- Text-to-image spacing: 25-35px vertically and 30-40px horizontally
