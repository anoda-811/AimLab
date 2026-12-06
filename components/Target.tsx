interface TargetProps {
  x: number;
  y: number;
  size: number;
  active?: boolean;
  transform?: string;
}

export function Target({
  x,
  y,
  size,
  active = false,
  transform,
}: TargetProps) {
  return (
    <div
      className={`target pointer-events-none absolute rounded-full ${
        active ? "target-active scale-110" : "target-idle"
      }`}
      style={{
        left: x,
        top: y,
        width: size,
        height: size,
        transform,
        transformOrigin: "center center",
      }}
    />
  );
}
