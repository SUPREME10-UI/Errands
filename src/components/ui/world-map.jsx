import { useMemo, useRef } from "react";
import { motion } from "framer-motion";
import DottedMap from "dotted-map";

export default function WorldMap({
  dots = [],
  lineColor = "#0052FF",
  showLabels = false,
  animationDuration = 2,
  staggerDelay = 0.3,
  loop = true,
}) {
  const svgRef = useRef(null);
  const map = useMemo(
    () => new DottedMap({ height: 100, grid: "diagonal" }),
    [],
  );

  const svgMap = useMemo(
    () => map.getSVG({
      radius: 0.22,
      color: "#7DA0C680",
      shape: "circle",
      backgroundColor: "transparent",
    }),
    [map],
  );

  const projectPoint = (lat, lng) => ({
    x: (lng + 180) * (800 / 360),
    y: (90 - lat) * (400 / 180),
  });

  const createCurvedPath = (start, end) => {
    const midX = (start.x + end.x) / 2;
    const midY = Math.min(start.y, end.y) - 50;
    return `M ${start.x} ${start.y} Q ${midX} ${midY} ${end.x} ${end.y}`;
  };

  const totalAnimationTime = Math.max(0, dots.length - 1) * staggerDelay + animationDuration;
  const fullCycleDuration = totalAnimationTime + 2;

  return (
    <div className="rme-world-map" aria-hidden="true">
      <img
        src={`data:image/svg+xml;utf8,${encodeURIComponent(svgMap)}`}
        className="rme-world-map-image"
        alt=""
        draggable={false}
      />
      <svg
        ref={svgRef}
        viewBox="0 0 800 400"
        className="rme-world-map-network"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="rme-map-path" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="8%" stopColor={lineColor} stopOpacity="1" />
            <stop offset="92%" stopColor="#F2C94C" stopOpacity="1" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <filter id="rme-map-glow">
            <feMorphology operator="dilate" radius="0.5" />
            <feGaussianBlur stdDeviation="1" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {dots.map((dot, index) => {
          const startPoint = projectPoint(dot.start.lat, dot.start.lng);
          const endPoint = projectPoint(dot.end.lat, dot.end.lng);
          const path = createCurvedPath(startPoint, endPoint);
          const startTime = (index * staggerDelay) / fullCycleDuration;
          const endTime = (index * staggerDelay + animationDuration) / fullCycleDuration;

          return (
            <g key={`route-${index}`}>
              <motion.path
                d={path}
                fill="none"
                stroke="url(#rme-map-path)"
                strokeWidth="1.5"
                initial={{ pathLength: 0 }}
                animate={loop ? { pathLength: [0, 0, 1, 1, 0] } : { pathLength: 1 }}
                transition={loop
                  ? {
                      duration: fullCycleDuration,
                      times: [0, startTime, endTime, totalAnimationTime / fullCycleDuration, 1],
                      ease: "easeInOut",
                      repeat: Infinity,
                    }
                  : { duration: animationDuration, delay: index * staggerDelay, ease: "linear" }}
              />
              <motion.circle
                r="4"
                fill="#F2C94C"
                initial={{ offsetDistance: "0%", opacity: 0 }}
                animate={loop
                  ? {
                      offsetDistance: ["0%", "0%", "100%", "100%", "100%"],
                      opacity: [0, 0, 1, 0, 0],
                    }
                  : { offsetDistance: "100%", opacity: 1 }}
                transition={loop
                  ? {
                      duration: fullCycleDuration,
                      times: [0, startTime, endTime, totalAnimationTime / fullCycleDuration, 1],
                      ease: "easeInOut",
                      repeat: Infinity,
                    }
                  : { duration: animationDuration, delay: index * staggerDelay, ease: "linear" }}
                style={{ offsetPath: `path('${path}')` }}
              />
              {[startPoint, endPoint].map((point, pointIndex) => (
                <motion.g
                  key={`point-${index}-${pointIndex}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2 }}
                >
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="4"
                    fill={pointIndex === 1 ? "#F2C94C" : lineColor}
                    filter="url(#rme-map-glow)"
                  />
                  <circle cx={point.x} cy={point.y} r="4" fill="none" stroke={pointIndex === 1 ? "#F2C94C" : lineColor} opacity="0.6">
                    <animate attributeName="r" from="4" to="14" dur="2s" begin="0s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.6" to="0" dur="2s" begin="0s" repeatCount="indefinite" />
                  </circle>
                </motion.g>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
