import { ImageCropDialog } from "@/components/ui/image-crop-dialog"

const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;base64," +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">' +
      '<rect width="800" height="600" fill="#c7d2fe"/>' +
      '<circle cx="400" cy="260" r="120" fill="#818cf8"/>' +
      '<rect x="200" y="420" width="400" height="140" fill="#6366f1"/>' +
      "</svg>",
  )

export function LogoCrop() {
  return (
    <ImageCropDialog
      open
      onClose={() => {}}
      imageSrc={PLACEHOLDER_IMAGE}
      aspect={1}
      onCropComplete={() => {}}
      title="Crop your logo"
    />
  )
}
