import Image, { type ImageProps } from "next/image";
import photos from "../photo-widths.json";

export default function Photo(props: ImageProps) {
  const {src, sizes, alt, className, loading, priority} = props;
  if (process.env.NEXT_PUBLIC_COMPACT_IMAGES !== "1" || typeof src !== "string" ||
      !Object.prototype.hasOwnProperty.call(photos, src)) return <Image {...props} />;

  const widths = photos[src as keyof typeof photos];
  const srcSet = widths.map((width, i) => {
    const url = i === widths.length - 1 ? src : "/compact/" + width + "-" + src.split("/").pop();
    return url + " " + width + "w";
  }).join(", ");
  // The standalone server has no runtime image optimizer. Preserve fill positioning.
  return <img alt={alt} className={className} decoding="async"
    loading={loading ?? "lazy"} fetchPriority={priority ? "high" : "auto"}
    style={{position:"absolute", inset:0, width:"100%", height:"100%", color:"transparent"}}
    sizes={sizes} srcSet={srcSet} src={src} />;
}
