import { globalStyle } from "@vanilla-extract/css";

// 시트의 키보드 처리와 접기 애니메이션에서 직접 찾는 선택자를 유지한다.
const narrow = "(max-width: 1100px)";
const desktop = "(min-width: 641px)";
const collapsed = ".shell-body.nav-off > .side";
const selected = {
  background: "var(--ds-selected)",
  color: "var(--ds-selected-ink)",
};

globalStyle(".side", {
  flex: "none",
  width: "var(--ds-panel-left)",
  display: "flex",
  flexDirection: "column",
  gap: "var(--ds-space-1)",
  padding: "var(--ds-panel-pad)",
  background: "var(--ds-panel)",
  borderRight: "1px solid var(--ds-line)",
  overflow: "auto",
  "@media": { [narrow]: { width: 52 } },
});
globalStyle(".side button", {
  justifyContent: "flex-start",
  width: "100%",
  height: "var(--ds-h-row)",
  padding: "0 var(--ds-space-4)",
  color: "var(--ds-ink-2)",
  fontWeight: "var(--ds-weight-regular)",
  "@media": { [narrow]: { justifyContent: "center", padding: 0 } },
});
globalStyle(".side button:hover:not(:disabled)", { background: "var(--ds-hover)" });
globalStyle(".side .ico", { color: "var(--ds-ink-3)" });
globalStyle(".side .nav", {
  display: "flex",
  alignItems: "center",
  gap: "var(--ds-space-3)",
  border: 0,
  borderRadius: "var(--ds-radius)",
  background: "transparent",
});
globalStyle(".side .nav[aria-current=true], .side .nav-lib[aria-pressed=true]", selected);
globalStyle(".side .nav > span", {
  flex: 1,
  textAlign: "left",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});
globalStyle(".side .nav > b", {
  fontWeight: "var(--ds-weight-regular)",
  fontSize: "var(--ds-text-meta)",
  color: "var(--ds-ink-3)",
  fontVariantNumeric: "tabular-nums",
});
globalStyle(".side .nav .st-ico", { width: 18, height: 18 });
globalStyle(".side-label", {
  display: "flex",
  alignItems: "center",
  margin: "var(--ds-space-5) 0 var(--ds-space-2)",
  padding: "0 var(--ds-space-4)",
  fontSize: "var(--ds-text-meta)",
  color: "var(--ds-ink-3)",
});
globalStyle(".side .nav > span, .side .nav > b, .side-label", {
  "@media": { [narrow]: { fontSize: 0 } },
});
globalStyle(".side .side-add", {
  marginLeft: "auto",
  width: 22,
  height: 22,
  padding: 0,
  justifyContent: "center",
  color: "var(--ds-ink-3)",
  "@media": { [narrow]: { display: "none" } },
});
globalStyle(".side .side-add .st-ico", { width: 16, height: 16 });

// #toggle-nav는 머리줄에 있으며 펼친 메뉴에서 이 높이만큼 자리를 비운다.
globalStyle(".side .side-top", { flex: "none", height: 30 });
globalStyle(".side .side-div", { height: 1, background: "var(--ds-line)", margin: "6px 4px 2px", flex: "none" });
globalStyle(".side .side-sp", { flex: 1 });
globalStyle(".side .nav.nav-idea", { position: "relative" });
globalStyle(".side .nav.nav-idea.open::after", {
  content: "''",
  position: "absolute",
  left: 21,
  top: 5,
  width: 6,
  height: 6,
  borderRadius: "50%",
  background: "#c0716a",
  boxShadow: "0 0 0 2px var(--ds-panel,#0d1117)",
});
globalStyle(".side .nav-lib .nav-led", {
  marginLeft: "auto",
  width: 7,
  height: 7,
  borderRadius: "50%",
  background: "#6ba4f8",
  boxShadow: "0 0 0 3px rgba(107,164,248,.18),0 0 8px rgba(107,164,248,.6)",
  flex: "none",
});
globalStyle(".side .nav-lib:disabled", { opacity: 0.38, cursor: "default", background: "none !important" });
globalStyle(".side .nav-trash", { color: "var(--ds-ink-3)" });
globalStyle(".side .nav-trash .st-ico", { color: "var(--st-trash,#8b949e)" });
globalStyle(".side .nav-bench", {
  borderTop: "1px solid var(--ds-line) !important",
  borderRadius: "0 !important",
  marginTop: 6,
});

// 접을 때 작은 화면에서는 통째로 숨기고, 큰 화면에서는 아이콘만 남긴다.
globalStyle(collapsed, {
  display: "none",
  "@media": { [desktop]: {
    display: "flex",
    width: 44,
    padding: "44px 4px 8px",
    alignItems: "center",
  } },
});
globalStyle(`${collapsed} .side-top, ${collapsed} .side-div, ${collapsed} .nav-lib .nav-led`, { display: "none" });
globalStyle(`${collapsed} .side-label`, {
  width: 22,
  height: 1,
  margin: "7px auto",
  background: "#3a424d",
  "@media": { [desktop]: { padding: 0, overflow: "hidden", fontSize: 0 } },
});
globalStyle(':root[data-theme="dark"]:not([data-palette="classic"]) .side-label', {
  background: "transparent !important",
});
globalStyle(`${collapsed} button`, {
  "@media": { [desktop]: { justifyContent: "center", padding: 0, width: 34, fontSize: 0, gap: 0 } },
});
globalStyle(`${collapsed} .side-add, ${collapsed} button > :not(svg):not(.ico)`, {
  "@media": { [desktop]: { display: "none" } },
});
