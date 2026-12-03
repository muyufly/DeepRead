# DeepRead 阅读器界面概念

界面概念图均展示 Windows 桌面阅读器的「辅助阅读」状态。图中的英文段落与阅读进度为示例数据。

## 第二轮 · 精简阅读器

基于纸白版式，阅读模式改为单个下拉菜单。`Aa` 收纳字号、行距和主题，更多菜单提供理解检验。文章使用一栏排版，进度缩为右下角的百分比。

- [默认阅读](A2-reader-collapsed.png)在公式下方仅显示一行「公式带读」入口。
- [展开批注](A2-reader-expanded.png)展示点击后的状态，说明直接接在公式下方，正文顺延。

两张图由内置 ImageGen 编辑生成。先从 A 图精简工具栏和批注，再以精简图为底图生成展开态。

<details>
<summary>第二轮生成提示词</summary>

**默认阅读**

```text
Use case: ui-mockup / reference edit. Edit the supplied DeepRead desktop reader screenshot into a substantially quieter new version of the same app. Full-bleed single desktop Windows screenshot, landscape 16:10, straight-on. Keep the fictional English article "A Short Guide to Self-Attention", the section "2. Scaled Dot-Product Attention", and the exact same correctly typeset equation Attention(Q, K, V) = softmax(QKᵀ / √dₖ)V. Keep an understated warm paper-white #FAF9F5 flat background. No stylized texture. Aim for a distraction-free long-form document, with a single 680px-ish center column and generous, even margins. Top bar: ultra-slim, with no visible vertical separators, background same as paper; only "← 书架", small muted current article title in sans serif, right-side text-mode dropdown "辅助 ⌄", "Aa", then a small ellipsis for reading tools, and tiny usual Windows controls at far right. One very faint bottom hairline at most. Remove the logo, product wordmark, three visible mode pills, all sidebar, utility labels and large chrome. Body: left align title in the article column, calm 34px editorial serif with medium weight, body 18–19px with 1.6 leading, sparingly bold section headings at 23px. Only one short term, "scaled dot-product attention", receives a barely visible muted sage underline. Center the equation in the column. Just below it, show the COLLAPSED annotation as a single small quiet text link "公式带读" plus a 12px down chevron, aligned with the text-column left margin; NO filled strip, NO boxed note, NO visible explanation, NO special background. Show original prose again below. Only a small quiet "38%" at bottom right for the reading progress; remove the full-width green bar. Main design criterion: the page reads as a continuous piece of English text, with the formula as its only large visual break. Use true Chinese glyphs and legible text. Keep all labels exactly as specified. Do not add other controls, decorative labels, artwork, shadows, color blocks, sliders, pointer, tooltip or popover.
```

**展开批注**

```text
Use case: ui-mockup, exact reference edit. Produce the expanded annotation state of this same DeepRead screenshot. Use the supplied image as the canvas and match its 16:10 framing. Change only the small sage green "公式带读" collapsed row directly below the equation and the vertical position of the paragraph that follows it. Invert its existing chevron upwards. Directly below its label, insert these two lines verbatim: "先比较查询与各键的相似度，再用 softmax 将分数转成权重。" and "除以 √dₖ 可以避免维度较高时，点积的幅度过大。" Quiet editorial treatment: use compact 16px regular-weight Chinese sans serif in muted charcoal, two lines of plain text with a small left indent. Same warm paper behind it, no card, no border, no filled panel, no badge, no chat. The original English paragraph that begins "Intuitively" shifts down just enough to make space for the note and carries on in the unchanged size, exact same measure and typography. Freeze the exact screenshot outside this local area: keep article title and section, formula and its exact mathematical layout, every other English word and line wrap, subtle term underline, toolbar and footer at their existing positions, and white margins. No added header, no other changes. This should look like the same reader just after one click.
```

</details>

## 第一轮 · 三套方向

| 方案 | 图稿 | 设计取舍 |
| --- | --- | --- |
| A · 纸白沉浸 | [A-paper-reader.png](A-paper-reader.png) | 隐藏侧栏。连续纸白底、宽边距和衬线正文强化纸书感。公式批注用浅鼠尾草绿和单侧细线嵌入正文。 |
| B · 文稿工作台 | [B-sheet-reader.png](B-sheet-reader.png) | 保留轻量侧栏。文章置于独立文稿区，术语卡贴着原文出现，书签就在释义旁。 |
| C · 深色夜读 | [C-night-reader.png](C-night-reader.png) | 隐藏侧栏。深灰背景、窄正文栏和低饱和绿适合夜间长文阅读。 |

## 设计依据与待确认项

- 用同一篇示例文章、三个阅读模式和公式批注比较布局。三个方案的共同目标是让读者随时回到原文。
- 借鉴 design-taste-frontend 的 Editorial greeting、Framed sheet、True-black flat 三张方向单，保留产品文档指定的纸白、深灰与鼠尾草绿。正文宽度和导航取舍依据长文阅读需求。侧栏是否保留与深浅主题可以分别选择。
- 待确认默认版式及批注样式。正式实现以产品文档为准，控制区采用无衬线，顶栏保留当前文章标题，公式和界面文案由应用渲染。
- 使用 Codex 内置 ImageGen 生成三张概念图，生成用的文章为虚构示例。开放许可内置文章及资源许可将在引入时单独登记。

## ImageGen 生成提示词

每次生成使用下列共用提示词，然后附上对应方向。

<details>
<summary>共用提示词与三个方向</summary>

```text
Use case: ui-mockup. Generate one flat, edge-to-edge desktop Windows app screenshot, landscape approximately 16:10, a high-fidelity review concept for DeepRead, a personal local-first English paper reader for Chinese-speaking students. Render a single cohesive actual product screen, straight on, fully visible, no external presentation frame, no device mockup. The English original is always visually primary: centered single-column text with long-form serif body, strong type contrast, several lines of readable real English on self-attention. Use a fictional example article titled "A Short Guide to Self-Attention", section "2. Scaled Dot-Product Attention", formula Attention(Q, K, V) = softmax(QKᵀ / √dₖ)V, and one subtle underlined mark on "scaled dot-product attention". Compact top toolbar with back label "Library", DeepRead name and small simple open-book mark, three-mode segment "纯净" "辅助" "深度" with only "辅助" selected in sage, an "Aa" typography control and unobtrusive "理解检验". Place a small inline annotation directly below the formula, with heading "公式带读 · 注意力权重", one concise Chinese line "缩放点积后，再将分数转换为权重。" and close chevron. Show a thin bottom progress bar with "38%". Keep desktop layout quiet, editorial, personal, focused. Use a clean CJK sans for Chinese; preserve proper glyph shapes. Flat opaque planes, subtle 1px strokes, NO gradients, no generic AI chatbot, no prominent assistant panel, no photography, no decorative labels, no unreadable microtext. Keep all visible text short and correct, give components breathing room, fit the screenshot in the whole canvas.
```

```text
Direction A — warm reading room. Use warm off-white paper (#F8F6F0), charcoal ink (#272825), restrained sage (#70856D). One continuous paper canvas, no sidebar and no boxed article; few hairline horizontal divisions. Generous whitespace with a modest 680px manuscript column; subtle editorial serif title, comfortable 20px book typography and paragraph spacing. Use sage only for the lowest-key mode selection, annotation line, marked term and progress. The formula annotation is expanded inside the text flow, just an understated hairline-left accent with a pale sage surface, allowing the next paragraph to resume naturally. Show additional original prose after the annotation. Make the screenshot serene, wide and uncluttered.
```

```text
Direction B — framed article sheet. Warm neutral grey desktop surround and a sharply aligned, near-white paper sheet inset within it by about 32px. Use a compact left navigation rail with just "Library", "Vocabulary", and "Settings", with small outlining icons, flat neutral background and no other destinations. The document is visually balanced, single-column and independently centered inside its sheet. On the marked phrase open a compact, anchored inline dictionary popover in an adjacent gutter, with a small bookmark icon, “缩放点积注意力”, and “Attention weighted by scaled query–key similarity.” Position it next to the marked line with a subtle connector and reserve gutter space so it never covers the manuscript. The expanded formula note is a calm inline ruled strip. Use consistent tight corners, 1px strokes, a warm paper white and desaturated sage only for meaningful states. Desktop productivity feeling without dashboard elements.
```

```text
Direction C — evening reader. Low-saturation warm graphite surround #202120 and reading plane #252624, ivory ink #EAE8E1, muted sage #A3B49D. Day-to-night legibility, no blue navy, no glow. Hide app sidebar. Condense the top controls into an understated toolbar, use slim separators and a stronger, book-like serif with an intimate narrower manuscript column. A fine lightness step around the expanded inline note and a thin moss border, simple equation centered above. Show a restrained next subsection or paragraph below the annotation. Photorealism is unnecessary; render sharp editorial typography and complete clean app chrome.
```

</details>
