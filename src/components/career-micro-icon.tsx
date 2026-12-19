// Motion adapted from React Bits Folder Float and Status Mark.
// https://reactbits.dev/micro/folder-float | https://reactbits.dev/micro/status-mark
// License and attribution: src/components/REACT_BITS_LICENSE.md
export function CareerMicroIcon({ kind }: { kind: "upload" | "resume" | "skills" }) {
  return <span className={`career-micro career-micro-${kind}`} aria-hidden="true">
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {kind === "upload" ? <>
        <g className="micro-paper micro-paper-back"><rect x="12" y="10" width="16" height="22" rx="2.5" /><path d="M16 16h8M16 20h8M16 24h5" /></g>
        <g className="micro-paper micro-paper-front"><rect x="12" y="10" width="16" height="22" rx="2.5" /><path d="M16 16h8M16 20h8M16 24h5" /></g>
        <g className="micro-cloud"><path d="M12 29H10a6 6 0 0 1-.5-12 10 10 0 0 1 19-1A6.5 6.5 0 0 1 30 29h-2" /><path className="micro-upload-arrow" d="M20 32V20m-5 5 5-5 5 5" /></g>
      </> : kind === "resume" ? <>
        <g className="micro-document"><path d="M24 7H13a3 3 0 0 0-3 3v20a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V14L24 7Z" /><path d="M24 7v7h7" /><path className="micro-draw micro-line-one" pathLength="1" d="M15 19h10" /><path className="micro-draw micro-line-two" pathLength="1" d="M15 24h10" /><path className="micro-draw micro-line-three" pathLength="1" d="M15 29h6" /></g>
        <path className="micro-spark" d="M32 22v8m-4-4h8" />
      </> : <>
        <g className="micro-target"><circle cx="20" cy="20" r="13" /><circle className="micro-target-inner" cx="20" cy="20" r="8" /><circle cx="20" cy="20" r="3" /></g><path className="micro-target-arrow" d="m21 19 12-12m-6 0h6v6" />
      </>}
    </svg>
  </span>;
}
