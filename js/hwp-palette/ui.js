import { CATALOG } from "./catalog.js?v=1.7.0-four-session-integration";
import { IMAGE_STYLES, physicalImageSize } from "./image.js?v=1.7.0-four-session-integration";
import {
  PaletteStore,
  CATEGORIES,
  clone,
  unique,
  walkBlocks,
  blockLabel,
  resolvedItem,
  libraryLookup,
  findFreeSpot,
  labelOf,
  itemBytes,
  bytesToBase64,
  readChip,
  installChip,
  exportChip,
  importProfile,
  mergeLegacyFiles,
  removeItem,
  styleActions,
  unzipPalette,
} from "./model.js?v=1.7.0-four-session-integration";
import { NativePalette } from "./native.js?v=1.7.0-four-session-integration";
import {
  buildWorkbook,
  workbookToMarkdown,
  answerText,
  QUESTION_HEADERS,
  blockRows,
  buildMacroWorkbook,
  blocksToMarkdown,
  buildQuestionWorkbook,
  excelStyles,
  slotNamesFor,
} from "./workbook.js?v=1.7.0-four-session-integration";
import {
  mountHwpPalette, mountPaletteManager, mountPaletteEditBar, openPaletteDialog as dialog,
} from "../generated/editors.js?v=1.7.0-four-session-integration";

const TYPE_CATEGORY = {
  char: "문자",
  function: "서식",
  template: "템플릿",
  form: "양식",
};
export function initPaletteWorkspace(panel, services) {
  const mount = document.createElement("section");
  mount.id = "exam-palette";
  mount.className = "palette-dock";
  mount.setAttribute("aria-label", "조판 팔레트");
  panel.querySelector(".exam-header").after(mount);
  const store = new PaletteStore(),
    native = new NativePalette(services.getBridge, store, {
      replaceDocument: services.replaceDocument,
      notify: services.notify,
    });
  let activeTab = "메인", // 10-23: 학교 시험지 틀 6개는 뺐다(학교 양식 등록 기능으로 대신)
    editing = false,
    manager = null,
    managerView = null,
    managerCategory = "템플릿",
    filter = "",
    subcat = "",
    symbolGroup = "",
    symbolLimit = 80,
    selectedItem = null,
    dragging = null,
    restoreContent = null,
    boundFrame = null;
  const perform = (task) =>
    services.run(async () => {
      try {
        await task();
      } catch (e) {
        services.notify(e.message, true);
        throw e;
      }
    });
  const getTab = () =>
    store.state.config.palette_tabs.find((t) => t.name === activeTab) ||
    store.state.config.palette_tabs[0];
  const download = services.download;
  const filePicker = ({
    accept = "",
    multiple = false,
    directory = false,
  } = {}) =>
    new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.multiple = multiple;
      input.hidden = true;
      if (directory) {
        input.setAttribute("webkitdirectory", "");
        input.setAttribute("directory", "");
        input.multiple = true;
      }
      input.onchange = () => {
        const files = [...input.files];
        input.remove();
        resolve(files);
      };
      input.oncancel = () => {
        input.remove();
        resolve([]);
      };
      document.body.append(input);
      input.click();
    });

  const runAction = (action, target) => void perform(() => dispatch(action, target));
  const renderDock = mountHwpPalette(mount, {
    label: blockLabel, dispatch: runAction, edit: editBlock,
    execute: block => void perform(() => execute(block)),
    select(name) { activeTab = name; render(); },
    add() {
      dialog("새 물감 블럭", { kind: "new-block" }, {
        label: "등록하기",
        submit: box => editItem(box.querySelector('[name="kind"]').value),
      });
    },
  });
  function render() {
    if (!store.state) return;
    const tabs = store.state.config.palette_tabs,
      tab = getTab(),
      main = tabs.find((t) => t.name === "메인");
    activeTab = tab.name;
    renderDock({ tabs, tab, main, editing, next: store.state.config.next_number });
    if (manager?.isConnected) renderManager();
  }
  async function execute(block, context = null) {
    if (block.type === "stack") {
      const box = dialog(
        blockLabel(block),
        {
          kind: "stack", names: (block.items || []).map(b => blockLabel(b)),
          select(index) { box.close(); void perform(() => execute(block.items[index], context)); },
        },
      );
      return;
    }
    if (block.type === "builtin") {
      const actions = {
        convert: () => {
          const ctx = context || native.capture();
          return ctx.text.trim()
            ? native.convert(null, ctx)
            : openMarkdown(ctx);
        },
        spacing_fit: () => native.fitSpacing(),
        photo: () => openManager("사진"),
        special: () => openManager("특수기호"),
        form_fill: () => openManager("양식"),
        exam_excel: openExcel,
        search: () => openManager("전체"),
      };
      if (!actions[block.key])
        throw new Error(`알 수 없는 도구입니다: ${block.key}`);
      return actions[block.key]();
    }
    const item = resolvedItem(store.state, block);
    if (block.type === "char")
      return native.insertChar(
        item?.text ?? block.value ?? "",
        context || native.capture(),
      );
    if (block.type === "function")
      return native.applyFunctions(
        item ? styleActions(item) : block.actions || [],
        context || native.capture(),
      );
    if (!item)
      throw new Error(
        "연결된 물감을 찾지 못했습니다. 물감 창고에서 다시 연결해주세요.",
      );
    const ctx = context || native.capture();
    if (item.slot_count > 0) return fillItem(item, block.type === "form", ctx);
    return native.useItem(item, { form: block.type === "form", context: ctx });
  }
  function fillItem(item, form, context) {
    const names =
      item.slot_names?.length === item.slot_count
        ? item.slot_names
        : Array.from({ length: item.slot_count }, (_, i) => `빈칸 ${i + 1}`);
    dialog(
      `${item.name} · 채워 넣기`,
      { kind: "fill", names },
      {
        label: form ? "새 시험지로 열기" : "커서에 삽입",
        wide: true,
        submit: async (box) => {
          const lookup = libraryLookup(store.state),
            { buildLibraryPlan } = await import("./parser.js?v=1.7.0-four-session-integration");
          const fills = names.map((_, i) => {
            const value = box.querySelector(`[name="slot-${i}"]`).value;
            if (!value.trim()) return null;
            const plan = buildLibraryPlan(value, lookup);
            if (plan.ops.some((op) => ["template", "form"].includes(op[0])))
              throw new Error(
                "빈칸 안에는 문구·서식·사진·표를 넣어주세요. 템플릿은 따로 삽입합니다.",
              );
            if (plan.ops.length === 1 && plan.ops[0][0] !== "table")
              return plan.ops[0][1];
            return {
              kind: "multiline",
              lines: plan.ops.map((op) =>
                op[0] === "table"
                  ? { kind: "table", rows: op[1], cols: op[2], grid: op[3] }
                  : op[1],
              ),
            };
          });
          await services.withBusy(() =>
            native.useItem(item, { form, fills, context }),
          );
        },
      },
    );
  }
  function openMarkdown(context = native.capture(), value = context.text) {
    dialog(
      "마크다운 변환",
      { kind: "markdown", value },
      {
        label: "시험지에 변환",
        wide: true,
        submit: (box) =>
          services.withBusy(() =>
            native.convert(
              box.querySelector('[name="markdown"]').value,
              context,
            ),
          ),
      },
    );
  }
  function number() {
    dialog(
      "문항 번호",
      { kind: "number", number: store.state.config.next_number, auto: store.state.config.use_number },
      {
        submit: (box) =>
          store.update((s) => {
            const num = Number(box.querySelector('[name="number"]').value);
            if (!Number.isSafeInteger(num) || num < 1)
              throw new Error("문항 번호는 1 이상의 정수로 입력해주세요.");
            s.config.next_number = num;
            s.config.use_number = box.querySelector(
              '[name="use-number"]',
            ).checked;
          }),
      },
    );
  }
  function readActions(box) {
    return [...box.querySelectorAll("[data-function]:checked")].map((check) => {
      const f = CATALOG.functions.find((f) => f.key === check.dataset.function),
        input = box.querySelector(`[data-function-value="${f.key}"]`);
      return {
        func: f.key,
        ...(input
          ? { value: f.kind === "number" ? Number(input.value) : input.value }
          : {}),
      };
    });
  }
  async function editItem(cat, item = null) {
    let captured, bytes;
    if (["템플릿", "양식"].includes(cat) && !item) {
      const picked = await new Promise(resolve => {
        const choice = dialog(`${cat} 등록`, {
          kind: "choose", capture: cat === "템플릿",
          pick(value) { resolve(value); choice.close(); },
        });
        choice.addEventListener("close", () => resolve(null), { once: true });
      });
      if (!picked) return;
      if (picked === "capture") {
        captured = await native.captureTemplate();
        bytes = captured.bytes;
      } else {
        const [file] = await filePicker({ accept: ".hwp,.hwpx" });
        if (!file) return;
        bytes = new Uint8Array(await file.arrayBuffer());
        captured = await native.inspectFile(bytes);
        captured.file = file.name;
      }
    }
    dialog(
      item ? `${item.name} · 물감 수정` : `${cat} 물감 등록`,
      {
        kind: "register", category: cat, name: item?.name || captured?.file?.replace(/\.(hwp|hwpx)$/i, "") || "",
        label: item?.label || "", tags: (item?.tags || []).join(", "), subcat: item?.subcat || subcat,
        text: item?.text || "", slots: item?.slot_names || captured?.slot_names || [],
        count: item?.slot_count ?? captured?.slot_count ?? 0, catalog: CATALOG,
        actions: cat === "서식" && item ? styleActions(item) : [], capture: () => native.currentFormat(),
      },
      {
        wide: cat === "서식",
        submit: async (box) => {
          const name = box.querySelector('[name="name"]').value.trim(),
            label = labelOf(box.querySelector('[name="label"]').value || name);
          if (!name || !label) throw new Error("이름과 라벨을 입력해주세요.");
          const owner = CATEGORIES.flatMap((c) => store.state.library[c]).find(
            (i) => i.label === label && i.id !== item?.id,
          );
          if (owner)
            throw new Error(`'${label}' 라벨은 ${owner.name}에서 사용합니다.`);
          await store.update((s) => {
            const updated = {
              ...clone(item || {}),
              id: item?.id || crypto.randomUUID(),
              name,
              label,
              tags: box
                .querySelector('[name="tags"]')
                .value.split(/[#,\s]+/)
                .filter(Boolean),
              subcat: box.querySelector('[name="subcat"]').value.trim(),
            };
            if (cat === "문자")
              updated.text = box.querySelector('[name="text"]').value;
            else if (cat === "서식") {
              updated.actions = readActions(box);
              delete updated.fields;
            } else {
              updated.slot_names = box
                .querySelector('[name="slots"]')
                .value.split("\n");
              updated.slot_count =
                item?.slot_count ?? captured?.slot_count ?? 0;
              if (updated.slot_names.length !== updated.slot_count)
                throw new Error(
                  "빈칸 이름은 실제 빈칸 수에 맞춰 입력해주세요.",
                );
              if (bytes) {
                updated.asset = crypto.randomUUID();
                s.assets[updated.asset] = bytesToBase64(bytes);
                updated.file = captured.file || "capture.hwpx";
                updated.preview = captured.preview;
                delete updated.assetUrl;
              }
            }
            const idx = s.library[cat].findIndex((i) => i.id === updated.id);
            if (idx >= 0) s.library[cat][idx] = updated;
            else s.library[cat].push(updated);
            selectedItem = updated.id;
          });
        },
      },
    );
  }
  function toBlock(cat, item) {
    return {
      id: crypto.randomUUID(),
      type: {
        문자: "char",
        서식: "function",
        템플릿: "template",
        양식: "form",
      }[cat],
      ref: item.id,
      name: item.name,
      ...(cat === "문자" ? { value: item.text } : {}),
      span: 4,
      rows: 2,
    };
  }
  async function addBlock(cat, item, position = null) {
    await store.update((s) => {
      const t = s.config.palette_tabs.find((t) => t.name === activeTab);
      const b = toBlock(cat, item);
      Object.assign(
        b,
        position || findFreeSpot(t.blocks, t.cols, b.span, b.rows),
      );
      t.blocks.push(b);
    });
  }
  function editBlock(block) {
    const t = getTab();
    const box = dialog(
      "물감 블럭 설정",
      {
        kind: "block", block, name: block.name || blockLabel(block), catalog: CATALOG,
        duplicate: () => duplicate(), remove: () => remove(), unstack: () => unstack(),
      },
      {
        submit: async (box) =>
          store.update((s) => {
            const tab = s.config.palette_tabs.find((x) => x.name === t.name),
              b = tab.blocks.find((x) => x.id === block.id);
            b.name = box.querySelector('[name="name"]').value;
            b.span = Number(box.querySelector('[name="span"]').value);
            b.rows = Number(box.querySelector('[name="rows"]').value);
            b.row = Number(box.querySelector('[name="row"]').value);
            b.col = Number(box.querySelector('[name="col"]').value);
            if (
              b.span < 1 ||
              b.span > tab.cols ||
              b.rows < 1 ||
              b.rows > 16 ||
              b.col + b.span > tab.cols ||
              b.row < 0 ||
              b.col < 0
            )
              throw new Error(
                "블럭이 팔레트 격자 안에 들어가도록 입력해주세요.",
              );
            const overlap = tab.blocks.some(
              (x) =>
                x !== b &&
                b.row < x.row + x.rows &&
                b.row + b.rows > x.row &&
                b.col < x.col + x.span &&
                b.col + b.span > x.col,
            );
            if (overlap)
              throw new Error("다른 블럭과 겹칩니다. 빈 칸을 선택해주세요.");
            b.color = box.querySelector('[name="color"]').value;
            if (b.type === "char" && !b.ref)
              b.value = box.querySelector('[name="value"]').value;
            if (b.type === "function" && !b.ref) b.actions = readActions(box);
          }),
      },
    );
    function duplicate() {
      void perform(async () => {
        await store.update((s) => {
          const tab = s.config.palette_tabs.find((x) => x.name === t.name),
            copy = clone(block);
          copy.id = crypto.randomUUID();
          Object.assign(
            copy,
            findFreeSpot(tab.blocks, tab.cols, copy.span, copy.rows),
          );
          tab.blocks.push(copy);
        });
        box.close();
      });
    }
    function remove() {
      void perform(async () => {
        if (
          block.type === "builtin" &&
          block.key === "convert" &&
          [
            ...walkBlocks(
              store.state.config.palette_tabs.find((x) => x.name === "메인")
                .blocks,
            ),
          ].filter((b) => b.type === "builtin" && b.key === "convert")
            .length === 1
        )
          throw new Error("마지막 마크다운 변환 도구는 삭제할 수 없습니다.");
        await store.update(
          (s) =>
            (s.config.palette_tabs.find((x) => x.name === t.name).blocks =
              s.config.palette_tabs
                .find((x) => x.name === t.name)
                .blocks.filter((b) => b.id !== block.id)),
        );
        box.close();
      });
    }
    function unstack() {
      void perform(async () => {
        await store.update((s) => {
          const tab = s.config.palette_tabs.find((x) => x.name === t.name);
          tab.blocks = tab.blocks.filter((b) => b.id !== block.id);
          for (const it of block.items || [])
            tab.blocks.push({
              ...it,
              ...findFreeSpot(
                tab.blocks,
                tab.cols,
                it.span || 2,
                it.rows || 1,
              ),
            });
        });
        box.close();
      });
    }
  }
  function tabSettings(add = false) {
    const tab = getTab();
    const box = dialog(
      add ? "새 팔레트" : "팔레트 설정",
      {
        kind: "tab", add, name: add ? "" : tab.name, cols: add ? 8 : tab.cols, onAction: changeTab,
      },
      {
        submit: async (box) =>
          store.update((s) => {
            const name = box.querySelector('[name="name"]').value.trim(),
              cols = Number(box.querySelector('[name="cols"]').value);
            if (!name || cols < 8 || cols > 32 || !Number.isInteger(cols))
              throw new Error("이름과 8~32 사이의 가로 칸 수를 입력해주세요.");
            if (
              s.config.palette_tabs.some(
                (t) => t.name === name && (add || t.name !== tab.name),
              )
            )
              throw new Error("같은 이름의 팔레트가 있습니다.");
            if (!add && tab.name === "메인" && name !== "메인")
              throw new Error("공통 도구 팔레트의 이름은 메인입니다.");
            const next = add
              ? { name, cols, blocks: [] }
              : s.config.palette_tabs.find((t) => t.name === tab.name);
            next.name = name;
            next.cols = cols;
            if (add) s.config.palette_tabs.push(next);
            activeTab = name;
          }),
      },
    );
    function changeTab(action) {
      void perform(async () => {
        await store.update((s) => {
          const tabs = s.config.palette_tabs,
            index = tabs.findIndex((t) => t.name === tab.name);
          if (action === "tab-delete") {
            if (tab.name === "메인")
              throw new Error("공통 도구 팔레트는 삭제할 수 없습니다.");
            tabs.splice(index, 1);
            activeTab = tabs[0].name;
          } else if (action === "tab-copy") {
            const copy = clone(tab);
            copy.name = unique(tab.name, new Set(tabs.map((t) => t.name)));
            for (const b of walkBlocks(copy.blocks))
              b.id = crypto.randomUUID();
            tabs.splice(index + 1, 0, copy);
            activeTab = copy.name;
          } else {
            const target = index + (action === "tab-up" ? -1 : 1);
            if (target >= 0 && target < tabs.length)
              [tabs[index], tabs[target]] = [tabs[target], tabs[index]];
          }
        });
        box.close();
      });
    }
  }
  function openManager(category = "템플릿") {
    if (!store.state) return;
    if (manager) {
      managerCategory = category;
      renderManager();
      manager.focus();
      return;
    }
    managerCategory = category;
    editing = true;
    manager = document.createElement("section");
    manager.id = "palette-manager";
    manager.className = "palette-manager";
    manager.tabIndex = -1;
    manager.setAttribute("aria-label", "팔레트와 물감 설정");
    panel.append(manager);
    managerView = mountPaletteManager(manager, managerEvents);
    manager.ondragstart = (e) => {
      const item = e.target.closest("[data-item]"),
        tool = e.target.closest("[data-tool]");
      if (item)
        dragging = { category: item.dataset.category, ref: item.dataset.item };
      else if (tool) dragging = { tool: tool.dataset.tool };
      if (dragging) e.dataTransfer.setData("text/plain", "5e-palette");
    };
    render();
    manager.focus();
  }
  function closeManager() {
    managerView?.dispose();
    managerView = null;
    manager = null;
    editing = false;
    render();
  }
  function managerItems() {
    const q = filter.toLowerCase();
    let pairs =
      managerCategory === "전체"
        ? CATEGORIES.flatMap((c) => store.state.library[c].map((it) => [c, it]))
        : CATEGORIES.includes(managerCategory)
          ? store.state.library[managerCategory].map((it) => [
              managerCategory,
              it,
            ])
          : [];
    return pairs.filter(
      ([, it]) =>
        (!subcat || it.subcat === subcat) &&
        (!q ||
          [it.name, it.label, ...(it.tags || []), it.preview || ""]
            .join(" ")
            .toLowerCase()
            .includes(q)),
    );
  }
  function renderManager() {
    const { config, photos, assets } = store.state;
    const pairs = managerItems(), item = pairs.find(([, it]) => it.id === selectedItem)?.[1];
    if (managerCategory === "문서 해체") scanDocument();
    const preview = item && (
      item.preview || item.text ||
      item.slot_names?.map((n, i) => `${i + 1}. ${n || "빈칸"}`).join("\n") ||
      styleActions(item).map(a => `${a.func} ${a.value ?? ""}`).join("\n")
    );
    managerView.render({
      category: managerCategory, categories: CATEGORIES, filter, subcat, selected: selectedItem,
      undo: !!store.undo.length, redo: !!store.redo.length, pairs, preview: preview || "",
      symbols: CATALOG.builtins, symbolLimit, symbolGroup, photos, assets, tools: CATALOG.tools,
      profile: config.active_profile, profiles: config.profiles, pieces: decomposition, scan: scanNumber,
    });
  }

  const update = change => void perform(() => store.update(change));
  const managerEvents = {
    dispatch: runAction,
    focusPiece(index) { native.assertContext(decomposeContext); native.focusPosition(decomposition[index].position); },
    filter(value) { filter = value; renderManager(); },
    subcat(value) { subcat = value; renderManager(); },
    group(value) { symbolGroup = value; symbolLimit = 80; renderManager(); },
    select(id) { selectedItem = id; renderManager(); },
    profile: name => update(s => { s.config.active_profile = name; }),
    use: (category, item) => void perform(() => execute(toBlock(category, item))),
    symbol: text => void perform(() => native.insertChar(text)),
    addSymbol: text => update(s => {
      const tab = s.config.palette_tabs.find(t => t.name === activeTab);
      tab.blocks.push({
        id: crypto.randomUUID(), type: "char", name: text, value: text, span: 1, rows: 1,
        ...findFreeSpot(tab.blocks, tab.cols),
      });
    }),
    tool: tool => update(s => {
      const tab = s.config.palette_tabs.find(t => t.name === activeTab);
      tab.blocks.push({
        id: crypto.randomUUID(), type: "builtin", key: tool.key, name: tool.name, span: 4, rows: 2,
        ...findFreeSpot(tab.blocks, tab.cols, 4, 2),
      });
    }),
    photo: image => void perform(() => native.executePlan({
      ops: [["rich_line", [{ text: "", style: null, image }]]], warnings: [],
    })),
    raiseFolder: folder => update(s => {
      const folders = [...new Set(s.photos.map(p => p.folder))];
      const index = folders.indexOf(folder);
      if (index < 1) return;
      [folders[index - 1], folders[index]] = [folders[index], folders[index - 1]];
      s.photos.sort((a, b) => folders.indexOf(a.folder) - folders.indexOf(b.folder));
    }),
    removeFolder: folder => update(s => { s.photos = s.photos.filter(p => p.folder !== folder); }),
    removePhoto: id => update(s => { s.photos = s.photos.filter(p => p.id !== id); }),
    size(id, width) {
      dialog("그림 삽입 크기", { kind: "size", width }, {
        submit: box => store.update(s => {
          const next = Number(box.querySelector('[name="width"]').value);
          if (next <= 0 || next > 180) throw new Error("너비는 0~180 mm 범위로 입력해주세요.");
          s.photos.find(p => p.id === id).widthMm = next;
        }),
      });
    },
  };
  async function photos(directory) {
    const files = await filePicker({
      accept: "image/*",
      multiple: true,
      directory,
    });
    if (!files.length) return;
    const records = [],
      assets = {};
    for (const file of files) {
      if (
        file.webkitRelativePath &&
        file.webkitRelativePath.split("/").length > 2
      )
        continue;
      if (!/\.(png|jpe?g|gif|webp|bmp)$/i.test(file.name)) continue;
      if (file.size > 32 * 1024 * 1024)
        throw new Error(`${file.name}: 그림 파일은 32 MB 이하여야 합니다.`);
      const bitmap = await createImageBitmap(file);
      const asset = crypto.randomUUID(),
        bytes = new Uint8Array(await file.arrayBuffer());
      assets[asset] = bytesToBase64(bytes);
      records.push({
        id: crypto.randomUUID(),
        asset,
        label: file.name.replace(/\.[^.]+$/, ""),
        folder: file.webkitRelativePath?.split("/")[0] || "",
        extension: file.name.split(".").pop().toLowerCase(),
        width: bitmap.width,
        height: bitmap.height,
        physicalSize: physicalImageSize(bytes, bitmap.width, bitmap.height),
      });
      bitmap.close();
    }
    await store.update((s) => {
      for (const r of records) {
        const old = s.photos.findIndex(
          (p) => p.label === r.label && p.folder === r.folder,
        );
        if (old >= 0) s.photos[old] = r;
        else s.photos.push(r);
      }
      Object.assign(s.assets, assets);
    });
    services.notify(`${records.length}개 그림을 연결했습니다.`);
  }
  async function importChipFlow() {
    const [file] = await filePicker({ accept: ".hwpal,.hwpc,.zip" });
    if (!file) return;
    const chip = readChip(new Uint8Array(await file.arrayBuffer())),
      preview = installChip(store.state, chip);
    dialog(
      "물감 칩 가져오기",
      {
        kind: "chip", name: chip.manifest.name || file.name, note: chip.manifest.note || "",
        tab: !!chip.tab, items: chip.items, report: preview.report,
      },
      {
        label: "등록",
        submit: () => store.commit(installChip(store.state, chip).state),
      },
    );
  }
  async function importLegacy() {
    const files = await filePicker({
      accept: ".json,.hwp,.hwpx,.zip",
      multiple: true,
    });
    if (!files.length) return;
    const jsons = [],
      assets = {};
    for (const file of files) {
      if (/\.json$/i.test(file.name))
        jsons.push([file.name, JSON.parse(await file.text())]);
      else if (/\.zip$/i.test(file.name)) {
        for (const [path, bytes] of Object.entries(
          unzipPalette(new Uint8Array(await file.arrayBuffer())),
        )) {
          // 윈도우 도구로 만든 ZIP은 폴더 구분을 역슬래시로 적기도 한다(1.8.0 X1).
          const name = path.split(/[\\/]/).at(-1);
          if (/\.json$/i.test(name))
            jsons.push([name, JSON.parse(new TextDecoder().decode(bytes))]);
          else if (/\.(hwp|hwpx)$/i.test(name)) assets[name] = bytes;
        }
      } else assets[file.name] = new Uint8Array(await file.arrayBuffer());
    }
    const modern = jsons.find(([, data]) => data.format === "5e-hwp-palette");
    if (modern) {
      await store.commit(modern[1]);
      return;
    }
    const config = jsons.find(
        ([name, data]) => name === "config.json" || data.palette_tabs,
      )?.[1],
      library = jsons.find(
        ([name, data]) =>
          name === "library.json" ||
          CATEGORIES.some((c) => Array.isArray(data[c])),
      )?.[1];
    if (!config && !library)
      throw new Error(
        "config.json 또는 library.json과 조각 파일을 함께 선택해주세요.",
      );
    await store.commit(mergeLegacyFiles(store.state, config, library, assets));
  }
  async function promptCopy(item) {
    let structure = item.preview;
    if (!structure && !item.mix)
      structure = (await native.inspectFile(await itemBytes(store.state, item)))
        .preview;
    let n = 0;
    const marked = (structure || item.slot_names?.join("\n") || "").replace(
      /\\([0-9A-Za-z가-힣_]{1,20})?\\|\\/g,
      (match, name) =>
        name === "본문"
          ? "〔여기부터 본문〕"
          : `【빈칸${++n}${name ? ":" + name : ""}】`,
    );
    const text = `다음은 한글 문서 양식 '${item.name}'의 참고 구조입니다. 표·병합·글자 모양은 원본 양식으로 출력됩니다.\n${marked}\n빈칸은 ${item.slot_count || 0}개입니다. 첫 줄은 \\${item.label}\\, 다음 줄부터 빈칸 순서대로 한 줄에 하나씩 답하세요. 여러 줄은 { }로 묶고 비울 칸에는 -만 씁니다. 설명·인사말은 넣지 마세요.`;
    await navigator.clipboard.writeText(text);
    services.notify("AI 프롬프트를 복사했습니다.");
  }
  async function mix(item, edit = false) {
    const items = store.state.library["템플릿"].filter(i => !i.mix);
    let refs = edit ? [...item.mix] : item ? [item.id] : [];
    dialog(
      edit ? "꾸러미 수정" : "템플릿 꾸러미",
      {
        kind: "mix", name: edit ? item.name : item ? item.name + " 꾸러미" : "",
        label: edit ? item.label : "", items, refs, onChange: next => { refs = next; },
      },
      {
        submit: async (box) => {
          const name = box.querySelector('[name="name"]').value.trim(),
            label = labelOf(box.querySelector('[name="label"]').value || name);
          if (!refs.length || !name || !label)
            throw new Error("이름과 조각을 선택해주세요.");
          const members = refs.map((ref) => items.find((i) => i.id === ref));
          await store.update((s) => {
            if (
              CATEGORIES.flatMap((c) => s.library[c]).some(
                (i) => i.label === label && (!edit || i.id !== item.id),
              )
            )
              throw new Error("이미 사용 중인 라벨입니다.");
            const next = {
              ...clone(edit ? item : {}),
              id: edit ? item.id : crypto.randomUUID(),
              name,
              label,
              mix: [...refs],
              slot_count: members.reduce(
                (sum, it) => sum + (+it.slot_count || 0),
                0,
              ),
              slot_names: members.flatMap((it) => it.slot_names || []),
              tags: item?.tags || [],
              subcat: item?.subcat || subcat,
            };
            if (edit)
              s.library["템플릿"][
                s.library["템플릿"].findIndex((i) => i.id === item.id)
              ] = next;
            else s.library["템플릿"].push(next);
          });
        },
      },
    );
  }
  let decomposition = [],
    decomposeContext = null;
  let scanNumber = 0;
  function scanDocument() {
    if (
      !decomposeContext ||
      decomposeContext.revision !== native.bridge().revision ||
      decomposeContext.generation !== native.bridge().generation
    ) {
      decomposition = native.scanDocument();
      decomposeContext = native.capture();
      scanNumber++;
    }
  }
  async function takePieces(bundle) {
    native.assertContext(decomposeContext);
    const indices = [...manager.querySelectorAll("[data-piece]:checked")].map(
      (input) => +input.dataset.piece,
    );
    if (!indices.length) throw new Error("저장할 조각을 고르세요.");
    const groups = [];
    for (const index of indices) {
      const last = groups.at(-1);
      if (
        bundle &&
        last &&
        index === last.at(-1) + 1 &&
        native.canGroup(
          decomposition[last.at(-1)].position,
          decomposition[index].position,
        )
      )
        last.push(index);
      else groups.push([index]);
    }
    if (bundle && groups.every((g) => g.length < 2))
      throw new Error("잇닿은 조각을 두 개 이상 고르세요.");
    const category = manager
        .querySelector('[name="decompose-subcat"]')
        .value.trim(),
      captured = [];
    for (const group of groups) {
      const first = decomposition[group[0]],
        last = decomposition[group.at(-1)],
        start = clone(first.position),
        end = { ...clone(last.position), charOffset: last.length },
        info = await native.captureTemplate({
          ...decomposeContext,
          position: start,
          selection: { start, end },
        });
      captured.push({
        info,
        name: first.preview.slice(0, 24) + (group.length > 1 ? " 묶음" : ""),
      });
    }
    await store.update((s) => {
      for (const { info, name } of captured) {
        const finalName = unique(
            name,
            new Set(s.library["템플릿"].map((i) => i.name)),
          ),
          asset = crypto.randomUUID(),
          id = crypto.randomUUID();
        s.assets[asset] = bytesToBase64(info.bytes);
        s.library["템플릿"].push({
          id,
          asset,
          name: finalName,
          label: unique(
            labelOf(finalName),
            new Set([...libraryLookup(s).keys()]),
            false,
          ),
          file: "capture.hwpx",
          slot_count: info.slot_count,
          slot_names: info.slot_names,
          preview: info.preview,
          tags: [],
          subcat: category,
        });
      }
    });
    services.notify(`${captured.length}개 조각을 물감 창고에 담았습니다.`);
  }
  function organize() {
    const cat = managerCategory;
    dialog(
      "하위 분류·태그 정리",
      { kind: "organize", subcat },
      {
        submit: (box) =>
          store.update((s) => {
            const oldCategory = box
                .querySelector('[name="old-subcat"]')
                .value.trim(),
              newCategory = box
                .querySelector('[name="new-subcat"]')
                .value.trim(),
              oldTag = box
                .querySelector('[name="old-tag"]')
                .value.trim()
                .replace(/^#/, ""),
              newTag = box
                .querySelector('[name="new-tag"]')
                .value.trim()
                .replace(/^#/, "");
            for (const item of s.library[cat]) {
              if (oldCategory && item.subcat === oldCategory)
                item.subcat = newCategory;
              if (oldTag)
                item.tags = [
                  ...new Set(
                    item.tags.flatMap((t) =>
                      t === oldTag ? (newTag ? [newTag] : []) : [t],
                    ),
                  ),
                ];
            }
            subcat = newCategory;
          }),
      },
    );
  }
  function editProfile() {
    const config = store.state.config,
      name = config.active_profile,
      spec = config.profiles[name];
    dialog(
      "조판 설정 수정",
      { kind: "profile", name, spec, imageStyles: IMAGE_STYLES },
      {
        wide: true,
        submit: async (box) =>
          store.update((s) => {
            const next = clone(spec),
              newName = box.querySelector('[name="name"]').value.trim();
            if (!newName) throw new Error("프리셋 이름을 입력해주세요.");
            for (const input of box.querySelectorAll(
              '[name]:not([name="name"]),[data-profile-key]',
            )) {
              const keys = (input.dataset.profileKey || input.name).split("."),
                parent = keys.length === 2 ? next[keys[0]] : next,
                key = keys.at(-1);
              parent[key] =
                input.type === "checkbox"
                  ? input.checked
                  : input.type === "number"
                    ? Number(input.value) *
                      (["indentation", "prev_spacing", "next_spacing"].includes(
                        key,
                      )
                        ? 100
                        : 1)
                    : input.value;
            }
            if (newName !== name && s.config.profiles[newName])
              throw new Error("같은 이름의 프리셋이 있습니다.");
            delete s.config.profiles[name];
            s.config.profiles[newName] = next;
            s.config.active_profile = newName;
          }),
      },
    );
  }
  // 조각 편집 막대 자리(11-17 결정, 시안 팔레트막대-파일단추.html). 막대가 「파일」·모드 탭을 덮지 않게
  // 넓은 창: 맨 위 줄 안, 모드 탭과 「파일」 사이 빈 자리(「파일」 바로 왼쪽).
  // 그 빈 자리가 막대 폭보다 좁으면: 맨 위 줄 바로 아래 한 줄(종이를 그만큼 아래로 밂).
  // 숫자를 박지 않고 실제 폭을 재서 고르고, 창·맨 위 줄 폭이 바뀌면 다시 고른다.
  function placeContentEditBar(bar) {
    const topbar = panel.querySelector(".exam-topbar");
    if (!topbar) return () => {};
    const GAP_FILE = 22, // 「파일」 왼쪽 여백(시안 right:262px = 파일 왼쪽 끝에서 22px)
      GAP_LEAD = 12; // 모드 탭과 띄울 최소 여백
    topbar.after(bar);
    const place = () => {
      if (!bar.isConnected) return;
      const actions = topbar.querySelector(".exam-actions");
      const file = actions?.querySelector(".exam-menu") || actions;
      if (!file) return;
      // 막대 왼쪽에 와 있는 마지막 요소(보통 모드 탭). 보이지 않는 것은 건너뛴다.
      const heading = actions.parentElement;
      let lead = null;
      for (const el of heading.children) {
        if (el === actions) break;
        if (el.getClientRects().length) lead = el;
      }
      bar.classList.remove("is-below");
      bar.style.top = bar.style.right = "";
      const panelBox = panel.getBoundingClientRect(),
        topBox = topbar.getBoundingClientRect(),
        fileBox = file.getBoundingClientRect(),
        leadRight = (lead || topbar.firstElementChild || topbar).getBoundingClientRect().right,
        barBox = bar.getBoundingClientRect();
      const room = fileBox.left - GAP_FILE - (leadRight + GAP_LEAD);
      if (barBox.width <= room && barBox.height <= topBox.height) {
        bar.style.top = `${Math.round(topBox.top - panelBox.top + (topBox.height - barBox.height) / 2)}px`;
        bar.style.right = `${Math.round(panelBox.right - fileBox.left + GAP_FILE)}px`;
      } else bar.classList.add("is-below");
    };
    place();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => place()) : null;
    observer?.observe(topbar);
    const actions = topbar.querySelector(".exam-actions");
    if (actions) observer?.observe(actions);
    window.addEventListener("resize", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
    };
  }
  async function editContent(item) {
    const context = native.capture(),
      bytes = await itemBytes(store.state, item);
    const restore = await services.beginContentEdit(bytes, item.name);
    restoreContent = restore;
    closeManager();
    const bar = document.createElement("div");
    bar.className = "palette-content-edit";
    panel.append(bar);
    const dispose = mountPaletteEditBar(bar, item.name, save, cancel);
    const stopPlacing = placeContentEditBar(bar);
    function save() {
      void perform(async () => {
        const bytes = new Uint8Array(await services.getBridge().exportHwpx()),
          info = await native.inspectFile(bytes);
        await store.update((s) => {
          const cat = CATEGORIES.find((c) =>
              s.library[c].some((i) => i.id === item.id),
            ),
            next = s.library[cat].find((i) => i.id === item.id);
          next.asset = crypto.randomUUID();
          s.assets[next.asset] = bytesToBase64(bytes);
          delete next.assetUrl;
          Object.assign(next, info);
          next.file = "edited.hwpx";
        });
        await restore();
        stopPlacing();
        dispose();
        restoreContent = null;
        openManager(
          CATEGORIES.find((c) =>
            store.state.library[c].some((i) => i.id === item.id),
          ) || "템플릿",
        );
      });
    }
    function cancel() {
      void perform(async () => {
        await restore();
        stopPlacing();
        dispose();
        restoreContent = null;
        openManager("템플릿");
      });
    }
  }
  function openExcel() {
    const lookup = libraryLookup(store.state),
      styles = excelStyles(store.state),
      templates = [...lookup].filter(
        ([, e]) => e[0] === "템플릿" && e[1].slot_count > 0,
      );
    const context = native.capture();
    let result = null;
    dialog("문항 엑셀", {
      kind: "excel", styles,
      templates: templates.map(([label, [, item]]) => {
        const slots = slotNamesFor(label, item);
        return {
          label, name: item.name,
          slots: slots.length ? slots : Array.from({ length: item.slot_count }, (_, i) => `빈칸 ${i + 1}`),
        };
      }),
      template(selected) { download(buildQuestionWorkbook(store.state, selected), "문항작성양식.xlsx"); },
      macro: () => void perform(async () => {
        const bytes = new Uint8Array(
          await (
            await fetch(
              new URL(
                "../../assets/hwp-palette/excel_block_template.xlsm",
                import.meta.url,
              ),
            )
          ).arrayBuffer(),
        );
        download(buildMacroWorkbook(bytes, store.state), "문항덩어리양식.xlsm");
      }),
      load: done => void perform(async () => {
        const [file] = await filePicker({ accept: ".xlsx,.xlsm" });
        if (!file) return;
        result = workbookToMarkdown(
          new Uint8Array(await file.arrayBuffer()),
          store.state,
        );
        done(result);
      }),
      toMarkdown: blocks => (result = blocksToMarkdown(blocks)),
      save: blocks => download(buildWorkbook(new Map([["시험지", blockRows(blocks)]])), "문항덩어리.xlsx"),
      copy: markdown => void navigator.clipboard.writeText(markdown),
      answers() {
        if (!result) throw new Error("작성한 엑셀을 먼저 불러오세요.");
        download(new Blob([answerText(result.answers)], { type: "text/tab-separated-values;charset=utf-8" }), "정답표.tsv");
      },
    }, {
      wide: true, label: "시험지에 변환",
      submit: box => services.withBusy(() => native.convert(box.querySelector('[name="markdown"]').value, context)),
    });
  }
  function help() {
    dialog("조판 팔레트 사용법", { kind: "help" }, { wide: true });
  }
  async function dispatch(action, target) {
    const pair = managerItems().find(([, i]) => i.id === selectedItem);
    const map = {
      "document-undo": () => native.bridge().input.performUndo(),
      "document-redo": () => native.bridge().input.performRedo(),
      "note-insert": async () => {
        await native.insertNote();
        closeManager();
        native.bridge().editor.element.focus();
      },
      "endnote-insert": async () => {
        await native.insertNote({ endnote: true });
        closeManager();
        native.bridge().editor.element.focus();
      },
      "note-delete": async () => {
        await native.deleteNote();
        closeManager();
        native.bridge().editor.element.focus();
      },
      organize,
      scan: () => {
        decomposeContext = null;
        renderManager();
      },
      slot: async () => {
        await native.insertChar("\\\\");
        decomposeContext = null;
        renderManager();
      },
      "take-each": () => takePieces(false),
      "take-bundle": () => takePieces(true),
      manager: () => openManager(),
      search: () => {
        openManager("전체");
        manager.querySelector("[data-palette-search]").focus();
      },
      help,
      markdown: () => openMarkdown(),
      number,
      "manager-close": closeManager,
      "new-tab": () => tabSettings(true),
      "tab-settings": () => tabSettings(),
      "settings-undo": () => store.undoChange(),
      "settings-redo": () => store.redoChange(),
      "chip-import": importChipFlow,
      "chip-export": async () =>
        download(
          await exportChip(store.state, { tab: getTab() }),
          getTab().name + ".hwpal",
        ),
      "legacy-import": importLegacy,
      backup: () =>
        download(
          new Blob([JSON.stringify(store.state, null, 2)], {
            type: "application/json",
          }),
          "5E-팔레트설정.json",
        ),
      recover: () => store.recover(),
      category: () => {
        managerCategory = target.dataset.category;
        subcat = "";
        selectedItem = null;
        renderManager();
      },
      "item-add": () => editItem(managerCategory),
      "item-block": () => pair && addBlock(...pair),
      "item-use": () => pair && execute(toBlock(...pair)),
      "item-edit": () =>
        pair && (pair[1].mix ? mix(pair[1], true) : editItem(...pair)),
      "item-content": () => pair && editContent(pair[1]),
      mix: () => mix(pair?.[1]),
      prompt: () => pair && promptCopy(pair[1]),
      "item-export": async () =>
        pair &&
        download(
          await exportChip(store.state, { items: [pair], name: pair[1].name }),
          pair[1].name + ".hwpal",
        ),
      "item-delete": () =>
        pair && store.update((s) => removeItem(s, pair[0], pair[1].id)),
      "photo-folder": () => photos(true),
      "photo-files": () => photos(false),
      "symbols-more": () => {
        symbolLimit += 80;
        renderManager();
      },
      "profile-delete": () =>
        store.update((s) => {
          const names = Object.keys(s.config.profiles);
          if (names.length < 2)
            throw new Error("마지막 조판 설정은 삭제할 수 없습니다.");
          delete s.config.profiles[s.config.active_profile];
          s.config.active_profile = names.find((n) => s.config.profiles[n]);
        }),
      "profile-edit": editProfile,
      "profile-copy": () =>
        store.update((s) => {
          const name = unique(
            s.config.active_profile,
            new Set(Object.keys(s.config.profiles)),
          );
          s.config.profiles[name] = clone(
            s.config.profiles[s.config.active_profile],
          );
          s.config.active_profile = name;
        }),
      "profile-export": () =>
        download(
          new Blob(
            [
              JSON.stringify(
                {
                  exam_scribe_profile: store.state.config.active_profile,
                  spec: store.state.config.profiles[
                    store.state.config.active_profile
                  ],
                },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
          store.state.config.active_profile + ".json",
        ),
      "profile-import": async () => {
        const [file] = await filePicker({ accept: ".json" });
        if (file)
          await store.commit(
            importProfile(store.state, JSON.parse(await file.text())),
          );
      },
    };
    if (map[action]) await map[action]();
    else if (action === "common") {
      const b = store.state.config.palette_tabs
        .find((t) => t.name === "메인")
        .blocks.find((b) => b.id === target.dataset.common);
      await execute(b);
    }
  }
  mount.addEventListener("dragstart", (e) => {
    const button = e.target.closest("[data-block]");
    if (button) {
      dragging = { block: button.dataset.block, tab: getTab().name };
      e.dataTransfer.setData("text/plain", "5e-palette");
    }
  });
  mount.addEventListener("dragover", (e) => {
    if (dragging) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    }
  });
  mount.addEventListener("drop", (e) => {
    if (!dragging) return;
    e.preventDefault();
    const grid = mount.querySelector("[data-grid]"),
      rect = grid.getBoundingClientRect(),
      tab = getTab(),
      size = rect.width / tab.cols,
      pos = {
        col: Math.max(
          0,
          Math.min(tab.cols - 1, Math.floor((e.clientX - rect.left) / size)),
        ),
        row: Math.max(0, Math.floor((e.clientY - rect.top) / size)),
      },
      drop = e.target.closest("[data-block]")?.dataset.block,
      source = dragging;
    dragging = null;
    void perform(() =>
      store.update((s) => {
        const tab = s.config.palette_tabs.find((t) => t.name === activeTab);
        let b;
        if (source.block) {
          const old = s.config.palette_tabs.find((t) => t.name === source.tab);
          b = old.blocks.find((b) => b.id === source.block);
          if (drop === b.id) return;
          old.blocks = old.blocks.filter((x) => x !== b);
        } else if (source.tool) {
          const tool = CATALOG.tools.find((t) => t.key === source.tool);
          b = {
            id: crypto.randomUUID(),
            type: "builtin",
            key: tool.key,
            name: tool.name,
            span: 4,
            rows: 2,
          };
        } else
          b = toBlock(
            source.category,
            s.library[source.category].find((i) => i.id === source.ref),
          );
        const target = tab.blocks.find((b) => b.id === drop);
        if (target) {
          if (target.type === "stack") target.items.push(b);
          else {
            const items = [clone(target), b];
            Object.assign(target, { type: "stack", name: "겹친 물감", items });
            delete target.ref;
          }
        } else {
          b.col = Math.min(pos.col, tab.cols - b.span);
          b.row = pos.row;
          if (
            tab.blocks.some(
              (x) =>
                b.row < x.row + x.rows &&
                b.row + b.rows > x.row &&
                b.col < x.col + x.span &&
                b.col + b.span > x.col,
            )
          )
            Object.assign(
              b,
              findFreeSpot(tab.blocks, tab.cols, b.span, b.rows),
            );
          tab.blocks.push(b);
        }
      }),
    );
  });
  mount.addEventListener("pointerdown", (e) => {
    const handle = e.target.closest(".palette-resize");
    if (!handle) return;
    e.preventDefault();
    e.stopPropagation();
    const button = handle.closest("[data-block]"),
      tab = getTab(),
      block = tab.blocks.find((b) => b.id === button.dataset.block),
      grid = mount.querySelector("[data-grid]"),
      rect = grid.getBoundingClientRect(),
      size = rect.width / tab.cols,
      start = {
        x: e.clientX,
        y: e.clientY,
        span: block.span,
        rows: block.rows,
      };
    handle.setPointerCapture(e.pointerId);
    const up = (event) => {
      handle.removeEventListener("pointerup", up);
      const span = Math.max(
          1,
          Math.min(
            tab.cols - block.col,
            start.span + Math.round((event.clientX - start.x) / size),
          ),
        ),
        rows = Math.max(
          1,
          Math.min(
            16,
            start.rows + Math.round((event.clientY - start.y) / size),
          ),
        );
      void perform(() =>
        store.update((s) => {
          const tab = s.config.palette_tabs.find((t) => t.name === activeTab),
            b = tab.blocks.find((b) => b.id === block.id);
          b.span = span;
          b.rows = rows;
          if (
            tab.blocks.some(
              (x) =>
                x !== b &&
                b.row < x.row + x.rows &&
                b.row + b.rows > x.row &&
                b.col < x.col + x.span &&
                b.col + b.span > x.col,
            )
          )
            Object.assign(b, findFreeSpot(tab.blocks, tab.cols, span, rows, b));
        }),
      );
    };
    handle.addEventListener("pointerup", up);
  });
  function keydown(e) {
    if (panel.hidden || e.isComposing || e.defaultPrevented || e.shiftKey)
      return;
    if (
      e.target.closest?.(".palette-dialog") ||
      (e.target.ownerDocument === document &&
        e.target.closest?.("input,textarea,select") &&
        !e.altKey)
    )
      return;
    const key = /^Key[A-Z]$/.test(e.code)
      ? e.code.slice(3).toLowerCase()
      : e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (!ctrl) return;
    if (e.altKey && key === "z") {
      e.preventDefault();
      void perform(() => native.bridge().input.performUndo());
    } else if (key === "t" && !e.metaKey) {
      e.preventDefault();
      void perform(() => execute({ type: "builtin", key: "convert" }));
    } else if (
      key === "f" &&
      (e.altKey || e.target.closest?.("#exam-palette,#palette-manager"))
    ) {
      e.preventDefault();
      openManager("전체");
      manager.querySelector("[data-palette-search]").focus();
    } else if (
      (e.key === "+" || e.key === "=") &&
      e.target.closest?.("#exam-palette,#palette-manager")
    ) {
      e.preventDefault();
      openManager();
    } else if (/^[1-9]$/.test(e.key) && !e.altKey) {
      e.preventDefault();
      const block = [...getTab().blocks].sort(
        (a, b) => a.row - b.row || a.col - b.col,
      )[+e.key - 1];
      if (block) void perform(() => execute(block));
    }
  }
  document.addEventListener("keydown", keydown);
  const ready = store
    .open()
    .then(() => {
      store.subscribe(render);
      render();
    })
    .catch((e) => {
      renderDock({ error: e.message });
      services.notify(
        "팔레트 설정을 읽지 못했습니다. 기존 설정을 보존했습니다.",
        true,
      );
    });
  return {
    ready,
    store,
    native,
    openManager,
    async attach() {
      await ready;
      const frame = services.getBridge()?.editor.element;
      if (frame?.contentDocument && frame !== boundFrame) {
        boundFrame = frame;
        frame.contentDocument.addEventListener("keydown", keydown);
      }
    },
    get contentEditing() {
      return !!restoreContent;
    },
    snapshot: () => clone(store.state),
    // 5E_hwp 집중 도구 줄(rhwp-exam-modes.js)이 팔레트 기능을 부르는 입구.
    // convert(마크다운)·spacing_fit(한 줄 맞춤)·photo·special·form_fill·exam_excel·search, capture(고른 부분을 양식으로 저장), manager(창고 탭)
    tool(key, arg) {
      if (key === "capture") return perform(() => editItem("템플릿"));
      if (key === "manager") return openManager(arg || "전체");
      if (key === "markdown") return openMarkdown(native.capture(), arg || "");
      return perform(() => execute({ type: "builtin", key }));
    },
  };
}
