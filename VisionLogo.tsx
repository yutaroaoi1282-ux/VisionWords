import React from "react";

interface VisionLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

export default function VisionLogo({ className = "", size = "md" }: VisionLogoProps) {
  const sizeClasses = {
    sm: "text-2xl tracking-normal",
    md: "text-4xl tracking-tight sm:text-5xl",
    lg: "text-5xl sm:text-6xl tracking-tight font-extrabold",
    xl: "text-6xl sm:text-7xl tracking-tighter"
  };

  return (
    <div className={`flex items-baseline font-sans select-none ${className}`} id="visionwords-logo">
      {/* "Vision" replication: Thick futuristic electric blue outlines with clean interior white/translucent fill */}
      <span 
        className={`font-black pr-1.5 leading-none transition-all duration-300`}
        style={{
          fontSize: size === "sm" ? "1.6rem" : size === "md" ? "2.6rem" : size === "lg" ? "3.6rem" : "4.6rem",
          fontWeight: 950,
          color: "#ffffff",
          WebkitTextStroke: "2.5px #00a2ff",
          textStroke: "2.5px #00a2ff",
          letterSpacing: "-0.05em",
          display: "inline-block",
        }}
      >
        Vision
      </span>
      {/* "Words" text: Solid modern soft charcoal/deep blue with gradient text, representing memory retention */}
      <span 
        className="font-bold tracking-tight bg-gradient-to-r from-slate-800 to-slate-900 bg-clip-text text-transparent leading-none"
        style={{
          fontSize: size === "sm" ? "1.3rem" : size === "md" ? "2.2rem" : size === "lg" ? "3.0rem" : "3.8rem",
          letterSpacing: "-0.03em"
        }}
      >
        Words
      </span>
    </div>
  );
}
