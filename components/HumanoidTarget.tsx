export type HumanoidPose = "stand" | "crouch" | "jump";

interface HumanoidTargetProps {
  x: number;
  groundY: number;
  width: number;
  standHeight: number;
  crouchScale?: number;
  pose: HumanoidPose;
  jumpOffset: number;
  facing?: 1 | -1;
  active?: boolean;
}

export function HumanoidTarget({
  x,
  groundY,
  width,
  standHeight,
  crouchScale = 0.55,
  pose,
  jumpOffset,
  facing = 1,
  active = false,
}: HumanoidTargetProps) {
  const scale = pose === "crouch" ? crouchScale : 1;
  const height = pose === "crouch" ? standHeight * crouchScale : standHeight;

  return (
    <div
      className={`humanoid-target pointer-events-none absolute ${active ? "humanoid-target-active" : ""}`}
      style={{
        left: x - width / 2,
        top: groundY - height - jumpOffset,
        width,
        height,
        zIndex: 20,
        transform: facing === -1 ? "scaleX(-1)" : undefined,
        transformOrigin: "center bottom",
      }}
    >
      <div
        className="humanoid-figure"
        style={{
          transform: `scaleY(${scale})`,
          transformOrigin: "bottom center",
        }}
      >
        <div className="humanoid-head" />
        <div className="humanoid-shoulders" />
        <div className="humanoid-torso" />
        <div className="humanoid-legs">
          <div className="humanoid-leg" />
          <div className="humanoid-leg" />
        </div>
      </div>
    </div>
  );
}
