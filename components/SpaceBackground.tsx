"use client";

export function SpaceBackground() {
  return (
    <div className="space-bg pointer-events-none absolute inset-0 overflow-hidden">
      <div className="stars stars-sm" />
      <div className="stars stars-md" />
      <div className="stars stars-lg" />
      <div className="nebula nebula-1" />
      <div className="nebula nebula-2" />
    </div>
  );
}
