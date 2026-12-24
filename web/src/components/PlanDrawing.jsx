// The floor plan as a light drawing. It shows at once while the 3D loads, and it is
// the picture for people whose phone can't run 3D or who prefer no movement.
export default function PlanDrawing({ className }) {
  return (
    <svg className={className} viewBox="-6.2 -5.6 12.4 10.6" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <path d="M-6.2-5.6h12.4v15h-12.4z" fill="#d8dfc8" />
      <text x="0" y="-4.3" textAnchor="middle" fontSize=".5" fontWeight="700" fill="#3f2a7a" fontFamily="var(--head)">Rent agreement</text>
      <g fill="none" stroke="#3f2a7a" strokeWidth=".07" strokeLinecap="round" pathLength="1">
        <path d="M-4.5 3.5H-5V-3.5H5V3.5H-3.5M-5-.5h3.8M-.3-.5H0M0-3.5v4.8M0 2.3v1.2M0 .5h3.95M4.85.5H5M2.4-3.5v4" />
        <path strokeWidth=".024" d="M-4.5 3.5v-1a1 1 0 0 1 1 1M-1.2-.5v-.9a.9.9 0 0 1 .9.9M0 1.3h1a1 1 0 0 1-1 1M4.85.5v-.9a.9.9 0 0 0-.9.9M-5 4.15H5" />
      </g>
    </svg>
  );
}
