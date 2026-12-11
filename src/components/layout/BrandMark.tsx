import clsx from "clsx";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={clsx("size-[34px] fill-none stroke-current stroke-[1.2] max-md:size-[29px]", className)}
      viewBox="0 0 36 36"
      aria-hidden="true"
    >
      <path d="M4 19c4-4 8-4 12 0s8 4 16 0M4 25c4-4 8-4 12 0s8 4 16 0M18 5v11M12 11l6-6 6 6" />
    </svg>
  );
}
