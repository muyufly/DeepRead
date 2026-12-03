# DeepRead 阅读器界面概念

三张图均展示 Windows 桌面阅读器的「辅助阅读」状态，使用相同的文章标题、自注意力公式和公式批注。图中的英文段落与阅读进度为示例数据，段落措辞随图稿略有变化。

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
