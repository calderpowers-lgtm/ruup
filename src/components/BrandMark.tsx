import { withBasePath } from "@/lib/base-path";

export function BrandMark({ size = 72 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={withBasePath("/brand/ruup-mark.svg")}
      alt="RUUP"
      width={size}
      height={size}
      className="rounded-[22%]"
    />
  );
}
