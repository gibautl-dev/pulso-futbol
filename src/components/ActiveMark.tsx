type ActiveMarkProps = {
  height?: number;
  className?: string;
};

/** Official Active Marketing isotipo (transparent PNG) for dark backgrounds. */
export function ActiveMark({ height = 16, className }: ActiveMarkProps) {
  const width = Math.round((height * 996) / 1320);
  return (
    <img
      src="/brand/active-mark.png"
      alt="Active Marketing"
      width={width}
      height={height}
      className={className}
      style={{ height, width, maxWidth: "none", flex: "none", objectFit: "contain" }}
      decoding="async"
    />
  );
}
