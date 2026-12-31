export function WorkflowIllustration() {
  return (
    <svg
      viewBox="0 0 460 272"
      fill="none"
      role="img"
      aria-label="Diagram showing how an unstructured client request is analysed into classified requirements, clarification questions, and a structured project brief."
      className="w-full h-auto max-w-[460px]"
    >
      <defs>
        <linearGradient id="wf-beam" x1="126" y1="136" x2="310" y2="136" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" stopOpacity="0.6" />
          <stop offset="50%" stopColor="#A78BFA" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="wf-hub" x1="168" y1="90" x2="256" y2="182" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312E81" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#115E59" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id="wf-sheet-edge" x1="290" y1="36" x2="444" y2="236" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5B4FC" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#5EEAD4" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="wf-top-bar" x1="290" y1="42" x2="442" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="52%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
      </defs>

      {/* Subtle architectural connecting paths */}
      <path
        d="M126 112 C 148 112, 152 136, 174 136"
        stroke="url(#wf-beam)"
        strokeWidth="1.5"
        strokeDasharray="3 4"
      />
      <path
        d="M126 160 C 148 160, 152 136, 174 136"
        stroke="url(#wf-beam)"
        strokeWidth="1.5"
        strokeDasharray="3 4"
      />
      <path
        d="M250 136 C 272 136, 272 78, 294 78"
        stroke="#5EEAD4"
        strokeWidth="1.5"
        strokeOpacity="0.8"
      />
      <path
        d="M250 136 L 294 136"
        stroke="#C4B5FD"
        strokeWidth="1.5"
        strokeOpacity="0.75"
      />
      <path
        d="M250 136 C 272 136, 272 194, 294 194"
        stroke="#818CF8"
        strokeWidth="1.5"
        strokeOpacity="0.75"
      />

      {/* Left card: Unstructured client request (schematic lines, zero fake copy) */}
      <g>
        <rect
          x="14"
          y="72"
          width="112"
          height="128"
          rx="12"
          fill="#151F36"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />
        <text
          x="26"
          y="94"
          fill="#94A3B8"
          fontSize="8.5"
          fontWeight="600"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.06em"
        >
          RAW REQUEST
        </text>
        <rect x="26" y="106" width="84" height="5" rx="2.5" fill="#475569" fillOpacity="0.75" />
        <rect x="26" y="118" width="68" height="5" rx="2.5" fill="#475569" fillOpacity="0.6" />
        {/* Highlighted vague phrase cue */}
        <rect x="26" y="130" width="54" height="9" rx="3" fill="#F59E0B" fillOpacity="0.22" stroke="#FBBF24" strokeOpacity="0.55" strokeWidth="0.75" />
        <rect x="30" y="133" width="46" height="3" rx="1.5" fill="#FDE68A" fillOpacity="0.85" />
        <rect x="26" y="146" width="88" height="5" rx="2.5" fill="#475569" fillOpacity="0.6" />
        {/* Highlighted explicit requirement cue */}
        <rect x="26" y="158" width="70" height="9" rx="3" fill="#14B8A6" fillOpacity="0.22" stroke="#2DD4BF" strokeOpacity="0.6" strokeWidth="0.75" />
        <rect x="30" y="161" width="62" height="3" rx="1.5" fill="#99F6E4" fillOpacity="0.9" />
        <rect x="26" y="175" width="48" height="5" rx="2.5" fill="#475569" fillOpacity="0.5" />
      </g>

      {/* Center node: Quote Verification & Validation Engine */}
      <g>
        <rect
          x="166"
          y="96"
          width="88"
          height="80"
          rx="16"
          fill="url(#wf-hub)"
          stroke="rgba(165,180,252,0.5)"
          strokeWidth="1.2"
        />
        <circle cx="210" cy="126" r="14" fill="rgba(255,255,255,0.08)" stroke="rgba(153,246,228,0.5)" strokeWidth="1" />
        <path
          d="M203.5 126.5L208 131L216.5 121.5"
          stroke="#5EEAD4"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="210"
          y="153"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="9"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.02em"
        >
          Check &amp; Verify
        </text>
        <text
          x="210"
          y="165"
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="7.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          Quote → Rule
        </text>
      </g>

      {/* Right panel: Structured Specification Brief & Outputs */}
      <g>
        <rect
          x="292"
          y="36"
          width="154"
          height="200"
          rx="14"
          fill="#FFFFFF"
          stroke="url(#wf-sheet-edge)"
          strokeWidth="1.2"
        />
        <rect x="292" y="36" width="154" height="5" rx="2.5" fill="url(#wf-top-bar)" />

        <text
          x="308"
          y="58"
          fill="#0F172A"
          fontSize="9"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.04em"
        >
          PROJECT BRIEF
        </text>

        {/* Row 1: Confirmed */}
        <g>
          <rect x="308" y="68" width="122" height="36" rx="7" fill="#F0FDFA" stroke="#99F6E4" strokeWidth="0.9" />
          <circle cx="321" cy="86" r="5" fill="#0D9488" />
          <path d="M318.8 86.2L320.4 87.8L323.5 84.4" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <text x="332" y="83" fill="#0F766E" fontSize="8" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            Confirmed scope
          </text>
          <rect x="332" y="89" width="76" height="4" rx="2" fill="#5EEAD4" fillOpacity="0.6" />
        </g>

        {/* Row 2: Unclear / Ambiguity */}
        <g>
          <rect x="308" y="114" width="122" height="36" rx="7" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="0.9" />
          <circle cx="321" cy="132" r="5" fill="#D97706" />
          <text x="321" y="135" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">?</text>
          <text x="332" y="129" fill="#92400E" fontSize="8" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            Unclear &amp; flagged
          </text>
          <rect x="332" y="135" width="66" height="4" rx="2" fill="#FBBF24" fillOpacity="0.65" />
        </g>

        {/* Row 3: Questions & Checklist */}
        <g>
          <rect x="308" y="160" width="122" height="36" rx="7" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="0.9" />
          <circle cx="321" cy="178" r="5" fill="#4F46E5" />
          <path d="M318.8 178H323.2M321 175.8V180.2" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <text x="332" y="175" fill="#3730A3" fontSize="8" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            Questions &amp; deliverables
          </text>
          <rect x="332" y="181" width="84" height="4" rx="2" fill="#818CF8" fillOpacity="0.55" />
        </g>

        {/* Bottom footer line representing export/local save */}
        <rect x="308" y="210" width="60" height="4" rx="2" fill="#CBD5E1" />
        <rect x="380" y="207" width="50" height="10" rx="5" fill="#0F172A" />
        <text x="405" y="214.2" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
          Brief ready
        </text>
      </g>

      {/* Connector endpoint dots */}
      <circle cx="126" cy="112" r="2.5" fill="#818CF8" />
      <circle cx="126" cy="160" r="2.5" fill="#2DD4BF" />
      <circle cx="292" cy="78" r="2.5" fill="#2DD4BF" />
      <circle cx="292" cy="136" r="2.5" fill="#FBBF24" />
      <circle cx="292" cy="194" r="2.5" fill="#818CF8" />
    </svg>
  );
}
