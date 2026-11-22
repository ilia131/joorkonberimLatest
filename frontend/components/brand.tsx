import Link from "next/link";
import Image from "next/image";
export function Brand(){return <Link href="/" className="brand" aria-label="جور کن بریم، صفحه اصلی"><Image src="/images/brand-logo.png" alt="نشان جور کن بریم" width={86} height={86}/><span>جور کن بریم<small>با هم، به جاهای قشنگ‌تر</small></span></Link>}
