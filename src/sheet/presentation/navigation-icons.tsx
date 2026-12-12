// 왼쪽 메뉴는 개별 문항의 진행률 대신 단계마다 정해진 모양을 쓴다.
type Stage = "work" | "done";
const sector = {
  idea: "M12 12V5.4A6.6 6.6 0 0 1 18.60 12.00Z",
  work: "M12 12V5.4A6.6 6.6 0 0 1 12.00 18.60Z",
  done: "M12 12V5.4A6.6 6.6 0 1 1 5.40 12.00Z",
};

export function QuestionIcon({ stage }: { stage: Stage | "idea" }) {
  return (
    <svg className={`st-ico st-q-${stage}`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <g fill="currentColor"><path d={sector[stage]} /></g>
    </svg>
  );
}

export function ExamIcon({ stage }: { stage: Stage | "new" | "ended" }) {
  return (
    <svg className={`st-ico st-e-${stage}`} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeLinejoin="round">
        <path d="M5 3.5h10.5L19.5 7.5V19.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"
          strokeWidth="1.5" strokeDasharray={stage === "new" ? "2.2 2.2" : undefined} />
        <path d="M15.5 3.5v3a1 1 0 0 0 1 1h3" strokeWidth="1.3" />
        <path d="M6.6 6.6h6.4" strokeWidth="1.3" strokeLinecap="round" />
        {stage === "new"
          ? <path d="M12 10.5v6M9 13.5h6" strokeWidth="1.6" strokeLinecap="round" />
          : <path d="M12 9.2v9.4" strokeWidth=".9" opacity=".55" />}
      </g>
      <g fill="currentColor">
        {stage === "ended" && <rect x="6.2" y="8.8" width="11.6" height="10.2" rx="1.2" />}
        {(stage === "work" || stage === "done") && <>
          <rect x="6.6" y="9.20" width="4.8" height="4.20" rx=".8" />
          <rect x="6.6" y="14.40" width="4.8" height="4.20" rx=".8" />
        </>}
        {stage === "done" && <>
          <rect x="12.6" y="9.20" width="4.8" height="4.20" rx=".8" />
          <rect x="12.6" y="14.40" width="4.8" height="4.20" rx=".8" />
        </>}
      </g>
      {stage === "ended" && <path className="st-mark" d="m9 13.9 2 2 4-4" fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

const lineIcon = {
  className: "st-ico", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
} as const;

export const trashIcon = (
  <svg {...lineIcon} className="st-ico st-trash">
    <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.3 1.3 0 0 0 1.3 1.2h6.6a1.3 1.3 0 0 0 1.3-1.2L17.5 7" />
    <path d="M10.2 10.8v6M13.8 10.8v6" />
  </svg>
);

export const libraryIcon = (
  <svg {...lineIcon}>
    <path d="M5 4.5h3v15H5zM10 4.5h3v15h-3z" />
    <path d="m15.2 5.4 2.9-.8 3.6 14.4-2.9.8z" />
  </svg>
);

export const clipboardIcon = (
  <svg {...lineIcon}>
    <path d="M8.6 4.6H6.6a2.1 2.1 0 0 0-2.1 2.1v12.2a2.1 2.1 0 0 0 2.1 2.1h10.8a2.1 2.1 0 0 0 2.1-2.1V6.7a2.1 2.1 0 0 0-2.1-2.1h-2" />
    <rect x="8.6" y="2.8" width="6.8" height="3.6" rx="1.2" />
    <path d="M10.4 10.4v-.3c0-.5.4-.9.9-.9h4.4c.5 0 .9.4.9.9v3.6c0 .5-.4.9-.9.9h-.4" />
    <rect x="7.8" y="11.4" width="6.8" height="5.6" rx=".9" />
    <circle cx="9.9" cy="13.4" r=".75" fill="currentColor" stroke="none" />
  </svg>
);

export const cardIcon = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="1.5" />
    <path d="M8 9h8M8 13h8M8 17h5" />
  </svg>
);
