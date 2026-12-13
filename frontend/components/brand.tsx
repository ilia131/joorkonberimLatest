import Link from "next/link";
import Image from "next/image";
export function Brand(){return <Link href="/" className="brand" aria-label="جور کن بریم، صفحه اصلی"><Image src={process.env.NEXT_PUBLIC_COMPACT_IMAGES === "1" ? "/compact/brand.webp" : "/images/brand-logo.png"} loading="eager" alt="نشان جور کن بریم" width={86} height={86}/><span>جور کن بریم<small>با هم، به جاهای قشنگ‌تر</small></span></Link>}
