"use client";

import React, { useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ImagePlus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  createDefaultDiagram,
  type DiagramAlignment,
  type DiagramConfig,
  type DiagramPlacement,
  type DiagramTarget,
} from "@/lib/types";
import {
  resizeImageFile,
  type ImageResizePreset,
} from "@/lib/imageResize";

interface DiagramManagerProps {
  diagrams: DiagramConfig[];
  onChange: (next: DiagramConfig[]) => void;
  isMcq: boolean;
  target?: DiagramTarget;
  maxWidthOverrideMm?: number;
  onInsertPlaceholder?: (key: string, inline?: boolean) => void;
  onMovePlaceholder?: (
    key: string,
    direction: "up" | "down",
    mode?: "wrap" | "block"
  ) => void;
}

export async function uploadImageFile(
  file: File,
  maxWidthPx: ImageResizePreset = 1200
): Promise<string> {
  const { file: preparedFile } = await resizeImageFile(file, maxWidthPx);
  const formData = new FormData();
  formData.append("file", preparedFile);
  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Upload failed. Check the file format and try again.");
  }
  return data.url as string;
}

const PLACEMENT_OPTIONS: Array<{
  value: DiagramPlacement;
  label: string;
  hint: string;
}> = [
  {
    value: "ABOVE_TEXT",
    label: "Above text",
    hint: "Placed cleanly at the top above the text",
  },
  {
    value: "BELOW_TEXT",
    label: "Below text",
    hint: "Placed cleanly underneath the text",
  },
  {
    value: "SIDE_BY_SIDE",
    label: "Side by side",
    hint: "Fixed text and diagram column split with no wrapping",
  },
  {
    value: "WRAP_TEXT",
    label: "Wrap text",
    hint: "Floats left or right so text wraps beside it and returns to full width below",
  },
  {
    value: "INLINE_PLACEHOLDER",
    label: "In text (middle)",
    hint: "Places a centered or aligned image anywhere in the middle of the text",
  },
  {
    value: "FREE_BOX",
    label: "Free box",
    hint: "Exact X and Y millimeter position inside a fixed height container",
  },
];

const PLACEMENT_NAMES: Record<DiagramPlacement, string> = {
  ABOVE_TEXT: "Above text",
  BELOW_TEXT: "Below text",
  SIDE_BY_SIDE: "Side by side",
  WRAP_TEXT: "Wrap text",
  INLINE_PLACEHOLDER: "In text (middle)",
  FREE_BOX: "Free box",
};

export function DiagramManager({
  diagrams,
  onChange,
  isMcq,
  target = "QUESTION",
  maxWidthOverrideMm,
  onInsertPlaceholder,
  onMovePlaceholder,
}: DiagramManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resizePreset, setResizePreset] = useState<ImageResizePreset>(1200);
  const [resizeNote, setResizeNote] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isExplanation = target === "EXPLANATION";
  const maxWidthMm = maxWidthOverrideMm ?? (isExplanation ? 82 : 186);
  const widthPresets = isExplanation ? [35, 55, 70, 82] : [45, 75, 110, 150];

  const handleFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (fileArr.length === 0) {
      setError("Select or paste a PNG, JPG, WebP, or SVG image.");
      return;
    }

    setError(null);
    setResizeNote(null);
    setUploading(true);
    try {
      const uploaded: DiagramConfig[] = [];
      let nextIdx = diagrams.length + 1;
      const notes: string[] = [];
      for (const file of fileArr) {
        const result = await resizeImageFile(file, resizePreset);
        if (result.resized) {
          notes.push(`${result.originalKb} KB to ${result.finalKb} KB`);
        }
        const formData = new FormData();
        formData.append("file", result.file);
        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error || "Upload failed. Check the file format and try again."
          );
        }
        uploaded.push(
          createDefaultDiagram(data.url as string, nextIdx, isMcq, target)
        );
        nextIdx += 1;
      }
      const nextList = [...diagrams, ...uploaded];
      onChange(nextList);
      if (notes.length > 0) {
        setResizeNote(`Optimized image (${notes.join(", ")})`);
      }
      if (uploaded[0]) setExpandedId(uploaded[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await handleFiles(imageFiles);
    }
  };

  const updateDiagram = (id: string, patch: Partial<DiagramConfig>) => {
    onChange(diagrams.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDiagram = (id: string) => {
    onChange(diagrams.filter((d) => d.id !== id));
  };

  const moveDiagram = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= diagrams.length) return;
    const copy = [...diagrams];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      {/* Upload and Clipboard Paste Dropzone */}
      <div
        tabIndex={0}
        onPaste={handlePaste}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) {
            handleFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded border border-dashed p-3.5 transition-colors duration-200 ${dragOver
            ? "border-accent bg-accent-subtle/40"
            : "border-rule-2 bg-paper hover:border-ink-2"
          }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ImagePlus className="h-5 w-5 text-muted shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-ink">
                Drop an image here or click and press{" "}
                <kbd className="rounded border border-rule-2 bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
                  Ctrl+V
                </kbd>
              </div>
              <div className="text-xs text-muted">
                Large screenshots are resized automatically for crisp A4 print
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Resize image on upload"
              value={resizePreset}
              onChange={(e) =>
                setResizePreset(Number(e.target.value) as ImageResizePreset)
              }
              className="field-input w-auto min-h-8 py-1 text-xs"
            >
              <option value={1200}>Resize: 1200 px (Auto)</option>
              <option value={800}>Resize: 800 px (Compact)</option>
              <option value={1600}>Resize: 1600 px (High)</option>
              <option value={0}>Resize: Original size</option>
            </select>

            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary shrink-0"
            >
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading…" : "Browse file"}
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>
      </div>

      {resizeNote && (
        <div
          role="status"
          className="rounded border px-3 py-1.5 text-xs tabular-nums"
          style={{
            borderColor: "var(--color-rule)",
            backgroundColor: "var(--color-paper)",
            color: "var(--color-ink-2)",
          }}
        >
          {resizeNote}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded border px-3 py-2 text-xs"
          style={{
            borderColor: "var(--color-danger-rule)",
            backgroundColor: "var(--color-danger-bg)",
            color: "var(--color-danger)",
          }}
        >
          {error}
        </div>
      )}

      {/* Attached Diagrams List */}
      {diagrams.length > 0 && (
        <div className="divide-y divide-rule border border-rule rounded bg-surface">
          {diagrams.map((diag, idx) => {
            const isOpen = expandedId === diag.id || diagrams.length === 1;
            return (
              <div key={diag.id}>
                <div className="flex items-center justify-between gap-2 bg-paper px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : diag.id)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={diag.url}
                      alt=""
                      className="h-9 w-12 rounded-sm border border-rule bg-white object-contain p-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink truncate">
                        Diagram {idx + 1}: {PLACEMENT_NAMES[diag.placement]}
                      </div>
                      <div className="text-xs text-muted tabular-nums">
                        {diag.widthMm} mm wide, {diag.alignment}
                        {diag.placement === "INLINE_PLACEHOLDER"
                          ? `, [${diag.placeholderKey || `IMG_${idx + 1}`}]`
                          : ""}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveDiagram(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move diagram up"
                      className="btn-ghost px-1.5"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDiagram(idx, 1)}
                      disabled={idx === diagrams.length - 1}
                      aria-label="Move diagram down"
                      className="btn-ghost px-1.5"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDiagram(diag.id)}
                      aria-label="Remove diagram"
                      className="btn-ghost px-1.5 hover:text-[var(--color-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="p-3.5 space-y-4 text-xs border-t border-rule">
                    {/* Placement Mode */}
                    <div>
                      <span className="block font-medium text-ink mb-1.5">
                        Placement mode
                      </span>
                      <div
                        className={`grid gap-1.5 ${
                          isExplanation
                            ? "grid-cols-2 sm:grid-cols-4"
                            : "grid-cols-2 sm:grid-cols-3"
                        }`}
                      >
                        {PLACEMENT_OPTIONS.filter(
                          (opt) =>
                            !isExplanation ||
                            (opt.value !== "FREE_BOX" &&
                              opt.value !== "WRAP_TEXT")
                        ).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            title={opt.hint}
                            onClick={() =>
                              updateDiagram(diag.id, { placement: opt.value })
                            }
                            className={`rounded border px-2 py-1.5 text-center font-medium transition-colors duration-150 ${
                              diag.placement === opt.value
                                ? "border-ink bg-ink text-surface"
                                : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Wrap Text (Square Float) controls */}
                    {diag.placement === "WRAP_TEXT" && (
                      <div className="well p-3 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <span className="block font-medium text-ink mb-1">
                              Wrap side
                            </span>
                            <div className="grid grid-cols-2 gap-1">
                              {(
                                [
                                  { val: "right", label: "Wrap right" },
                                  { val: "left", label: "Wrap left" },
                                ] as const
                              ).map((side) => (
                                <button
                                  key={side.val}
                                  type="button"
                                  onClick={() =>
                                    updateDiagram(diag.id, {
                                      sidePosition: side.val,
                                    })
                                  }
                                  className={`rounded border py-1.5 font-medium transition-colors duration-150 ${
                                    (diag.sidePosition ?? "right") === side.val
                                      ? "border-ink bg-ink text-surface"
                                      : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                  }`}
                                >
                                  {side.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between font-medium text-ink mb-1 tabular-nums">
                              <span>Gap from text</span>
                              <span className="text-muted">
                                {(diag.sidePosition ?? "right") === "left"
                                  ? Math.max(diag.marginRightMm, 3)
                                  : Math.max(diag.marginLeftMm, 3)}{" "}
                                mm
                              </span>
                            </div>
                            <input
                              type="range"
                              min={2}
                              max={12}
                              value={
                                (diag.sidePosition ?? "right") === "left"
                                  ? Math.max(diag.marginRightMm, 3)
                                  : Math.max(diag.marginLeftMm, 3)
                              }
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if ((diag.sidePosition ?? "right") === "left") {
                                  updateDiagram(diag.id, { marginRightMm: val });
                                } else {
                                  updateDiagram(diag.id, { marginLeftMm: val });
                                }
                              }}
                              className="w-full accent-[var(--color-accent)]"
                            />
                          </div>
                        </div>

                        <div className="pt-2 border-t border-rule space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-ink">
                              Anchor position in text (
                              <span className="font-mono">
                                [{diag.placeholderKey || `IMG_${idx + 1}`}]
                              </span>
                              )
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {onMovePlaceholder && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onMovePlaceholder(
                                        diag.placeholderKey ||
                                          `IMG_${idx + 1}`,
                                        "up"
                                      )
                                    }
                                    className="btn-secondary min-h-7 py-1 px-2 text-xs"
                                    title="Move wrapped image up one line/part"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                    Move up
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onMovePlaceholder(
                                        diag.placeholderKey ||
                                          `IMG_${idx + 1}`,
                                        "down"
                                      )
                                    }
                                    className="btn-secondary min-h-7 py-1 px-2 text-xs"
                                    title="Move wrapped image down one line/part"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                    Move down
                                  </button>
                                </>
                              )}
                              {onInsertPlaceholder && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onInsertPlaceholder(
                                      diag.placeholderKey || `IMG_${idx + 1}`,
                                      true
                                    )
                                  }
                                  className="btn-secondary min-h-7 py-1 px-2 text-xs"
                                >
                                  Place at cursor
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] text-muted">
                            Text wraps beside this image and automatically
                            returns to full width underneath it. Use Move up /
                            Move down to slide it to any part like (iii) or (c).
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Inline Placeholder controls */}
                    {diag.placement === "INLINE_PLACEHOLDER" && (
                      <div className="well p-3 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="font-medium text-ink">
                            Section tag
                          </label>
                          <input
                            type="text"
                            value={
                              diag.placeholderKey ||
                              (isExplanation
                                ? `EXP_IMG_${idx + 1}`
                                : `IMG_${idx + 1}`)
                            }
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                placeholderKey: e.target.value.trim(),
                              })
                            }
                            className="field-input w-28 font-mono text-xs min-h-8 py-1"
                          />
                          {onMovePlaceholder && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onMovePlaceholder(
                                    diag.placeholderKey ||
                                      (isExplanation
                                        ? `EXP_IMG_${idx + 1}`
                                        : `IMG_${idx + 1}`),
                                    "up",
                                    "block"
                                  )
                                }
                                className="btn-secondary min-h-8 py-1 px-2 text-xs"
                                title="Move image up one line/part in the text"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                                Move up
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onMovePlaceholder(
                                    diag.placeholderKey ||
                                      (isExplanation
                                        ? `EXP_IMG_${idx + 1}`
                                        : `IMG_${idx + 1}`),
                                    "down",
                                    "block"
                                  )
                                }
                                className="btn-secondary min-h-8 py-1 px-2 text-xs"
                                title="Move image down one line/part in the text"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                                Move down
                              </button>
                            </>
                          )}
                          {onInsertPlaceholder && (
                            <button
                              type="button"
                              onClick={() =>
                                onInsertPlaceholder(
                                  diag.placeholderKey ||
                                    (isExplanation
                                      ? `EXP_IMG_${idx + 1}`
                                      : `IMG_${idx + 1}`)
                                )
                              }
                              className="btn-secondary min-h-8 py-1 text-xs"
                            >
                              Place at cursor
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-muted">
                          Appears centered (or Left/Right aligned) right inside
                          the middle of your text. Use Move up / Move down or
                          Place at cursor to position it between any two lines
                          or parts.
                        </p>

                        {!isExplanation && (
                          <div className="space-y-2.5 pt-2 border-t border-rule">
                            <div>
                              <span className="block font-medium text-ink mb-1">
                                How this tag displays in its section
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(
                                  [
                                    {
                                      val: "BLOCK",
                                      label: "Full-width block (between text)",
                                    },
                                    {
                                      val: "SIDE_BY_SIDE",
                                      label: "Side by side with this section",
                                    },
                                  ] as const
                                ).map((st) => (
                                  <button
                                    key={st.val}
                                    type="button"
                                    onClick={() =>
                                      updateDiagram(diag.id, {
                                        inlineStyle: st.val,
                                      })
                                    }
                                    className={`rounded border px-2 py-1.5 font-medium transition-colors duration-150 ${
                                      (diag.inlineStyle ?? "BLOCK") === st.val
                                        ? "border-ink bg-ink text-surface"
                                        : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {diag.inlineStyle === "SIDE_BY_SIDE" && (
                              <div className="space-y-2.5 pt-2 border-t border-rule">
                                <p className="text-[11px] text-muted">
                                  Separate essay parts with a blank line. Put [
                                  {diag.placeholderKey || `IMG_${idx + 1}`}]
                                  anywhere inside the part you want beside this
                                  image.
                                </p>
                                <div className="space-y-1.5">
                                  <div className="flex justify-between font-medium text-ink-2 tabular-nums">
                                    <span>
                                      Section text:{" "}
                                      {diag.splitRatioPercent ?? 62}%
                                    </span>
                                    <span>
                                      Diagram:{" "}
                                      {100 - (diag.splitRatioPercent ?? 62)}%
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={35}
                                    max={80}
                                    value={diag.splitRatioPercent ?? 62}
                                    onChange={(e) =>
                                      updateDiagram(diag.id, {
                                        splitRatioPercent: Number(
                                          e.target.value
                                        ),
                                      })
                                    }
                                    className="w-full accent-[var(--color-accent)]"
                                  />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div>
                                    <span className="block font-medium text-ink mb-1">
                                      Diagram side
                                    </span>
                                    <div className="grid grid-cols-2 gap-1">
                                      {(
                                        [
                                          {
                                            val: "right",
                                            label: "Right of text",
                                          },
                                          {
                                            val: "left",
                                            label: "Left of text",
                                          },
                                        ] as const
                                      ).map((side) => (
                                        <button
                                          key={side.val}
                                          type="button"
                                          onClick={() =>
                                            updateDiagram(diag.id, {
                                              sidePosition: side.val,
                                            })
                                          }
                                          className={`rounded border py-1 font-medium transition-colors duration-150 ${
                                            (diag.sidePosition ?? "right") ===
                                            side.val
                                              ? "border-ink bg-ink text-surface"
                                              : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                          }`}
                                        >
                                          {side.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div>
                                    <span className="block font-medium text-ink mb-1">
                                      Diagram vertical align
                                    </span>
                                    <div className="grid grid-cols-3 gap-1">
                                      {(
                                        [
                                          { val: "top", label: "Top" },
                                          { val: "middle", label: "Middle" },
                                          { val: "bottom", label: "Bottom" },
                                        ] as const
                                      ).map((a) => (
                                        <button
                                          key={a.val}
                                          type="button"
                                          onClick={() =>
                                            updateDiagram(diag.id, {
                                              sideVerticalAlign: a.val,
                                            })
                                          }
                                          className={`rounded border py-1 font-medium transition-colors duration-150 ${
                                            (diag.sideVerticalAlign ??
                                              "top") === a.val
                                              ? "border-ink bg-ink text-surface"
                                              : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                          }`}
                                        >
                                          {a.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Side by side split ratio & alignment controls */}
                    {diag.placement === "SIDE_BY_SIDE" && (
                      <div className="well p-3 space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex justify-between font-medium text-ink-2 tabular-nums">
                            <span>
                              Text column:{" "}
                              {diag.splitRatioPercent ??
                                (isExplanation ? 58 : 62)}
                              %
                            </span>
                            <span>
                              Diagram column:{" "}
                              {100 -
                                (diag.splitRatioPercent ??
                                  (isExplanation ? 58 : 62))}
                              %
                            </span>
                          </div>
                          <input
                            type="range"
                            min={35}
                            max={isExplanation ? 75 : 80}
                            value={
                              diag.splitRatioPercent ??
                              (isExplanation ? 58 : 62)
                            }
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                splitRatioPercent: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--color-accent)]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-rule">
                          <div>
                            <span className="block font-medium text-ink mb-1">
                              Diagram side
                            </span>
                            <div className="grid grid-cols-2 gap-1">
                              {(
                                [
                                  { val: "right", label: "Right of text" },
                                  { val: "left", label: "Left of text" },
                                ] as const
                              ).map((side) => (
                                <button
                                  key={side.val}
                                  type="button"
                                  onClick={() =>
                                    updateDiagram(diag.id, {
                                      sidePosition: side.val,
                                    })
                                  }
                                  className={`rounded border py-1 font-medium transition-colors duration-150 ${
                                    (diag.sidePosition ?? "right") === side.val
                                      ? "border-ink bg-ink text-surface"
                                      : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                  }`}
                                >
                                  {side.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {isExplanation && (
                            <div>
                              <span className="block font-medium text-ink mb-1">
                                Diagram vertical align
                              </span>
                              <div className="grid grid-cols-3 gap-1">
                                {(
                                  [
                                    { val: "top", label: "Top" },
                                    { val: "middle", label: "Middle" },
                                    { val: "bottom", label: "Bottom" },
                                  ] as const
                                ).map((a) => (
                                  <button
                                    key={a.val}
                                    type="button"
                                    onClick={() =>
                                      updateDiagram(diag.id, {
                                        sideVerticalAlign: a.val,
                                      })
                                    }
                                    className={`rounded border py-1 font-medium transition-colors duration-150 ${
                                      (diag.sideVerticalAlign ?? "top") ===
                                      a.val
                                        ? "border-ink bg-ink text-surface"
                                        : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                    }`}
                                  >
                                    {a.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {isExplanation && (
                          <div className="pt-2 border-t border-rule">
                            <span className="block font-medium text-ink mb-1">
                              Final answer line position
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  {
                                    val: true,
                                    label: "Beside diagram (under text)",
                                  },
                                  {
                                    val: false,
                                    label: "Below diagram (full width)",
                                  },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={String(opt.val)}
                                  type="button"
                                  onClick={() =>
                                    updateDiagram(diag.id, {
                                      optionsBesideDiagram: opt.val,
                                    })
                                  }
                                  className={`rounded border px-2 py-1.5 font-medium transition-colors duration-150 ${
                                    (diag.optionsBesideDiagram !== false) ===
                                    opt.val
                                      ? "border-ink bg-ink text-surface"
                                      : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {isMcq && !isExplanation && (
                          <div className="space-y-2.5 pt-2.5 border-t border-rule">
                            <div>
                              <span className="block font-medium text-ink mb-1">
                                MCQ answers position
                              </span>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(
                                  [
                                    {
                                      val: true,
                                      label: "Beside diagram (under text)",
                                    },
                                    {
                                      val: false,
                                      label: "Below diagram (full width)",
                                    },
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={String(opt.val)}
                                    type="button"
                                    onClick={() =>
                                      updateDiagram(diag.id, {
                                        optionsBesideDiagram: opt.val,
                                      })
                                    }
                                    className={`rounded border px-2 py-1.5 font-medium transition-colors duration-150 ${
                                      (diag.optionsBesideDiagram !== false) ===
                                      opt.val
                                        ? "border-ink bg-ink text-surface"
                                        : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {diag.optionsBesideDiagram !== false && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <span className="block font-medium text-ink mb-1">
                                    Answer vertical align
                                  </span>
                                  <div className="grid grid-cols-3 gap-1">
                                    {(
                                      [
                                        { val: "top", label: "Top" },
                                        { val: "middle", label: "Middle" },
                                        { val: "bottom", label: "Bottom" },
                                      ] as const
                                    ).map((a) => (
                                      <button
                                        key={a.val}
                                        type="button"
                                        onClick={() =>
                                          updateDiagram(diag.id, {
                                            optionsVerticalAlign: a.val,
                                          })
                                        }
                                        className={`rounded border py-1 font-medium transition-colors duration-150 ${
                                          (diag.optionsVerticalAlign ??
                                            "top") === a.val
                                            ? "border-ink bg-ink text-surface"
                                            : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                        }`}
                                      >
                                        {a.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div>
                                  <div className="flex justify-between font-medium text-ink mb-1 tabular-nums">
                                    <span>Gap above answers</span>
                                    <span className="text-muted">
                                      {diag.optionsTopGapMm ?? 3} mm
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={1}
                                    max={20}
                                    value={diag.optionsTopGapMm ?? 3}
                                    onChange={(e) =>
                                      updateDiagram(diag.id, {
                                        optionsTopGapMm: Number(e.target.value),
                                      })
                                    }
                                    className="w-full accent-[var(--color-accent)]"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Free Box coordinates */}
                    {diag.placement === "FREE_BOX" && (
                      <div className="well p-3 space-y-2">
                        <div className="font-medium text-ink">
                          Fixed height box coordinates (millimeters)
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="block">
                            <span className="text-muted">Box height</span>
                            <input
                              type="number"
                              min={15}
                              max={160}
                              value={diag.freeBoxHeightMm ?? 45}
                              onChange={(e) =>
                                updateDiagram(diag.id, {
                                  freeBoxHeightMm: Number(e.target.value),
                                })
                              }
                              className="field-input mt-1 font-mono text-xs min-h-8 py-1"
                            />
                          </label>
                          <label className="block">
                            <span className="text-muted">X offset</span>
                            <input
                              type="number"
                              min={0}
                              max={maxWidthMm}
                              value={diag.xMm ?? 10}
                              onChange={(e) =>
                                updateDiagram(diag.id, {
                                  xMm: Number(e.target.value),
                                })
                              }
                              className="field-input mt-1 font-mono text-xs min-h-8 py-1"
                            />
                          </label>
                          <label className="block">
                            <span className="text-muted">Y offset</span>
                            <input
                              type="number"
                              min={0}
                              max={140}
                              value={diag.yMm ?? 4}
                              onChange={(e) =>
                                updateDiagram(diag.id, {
                                  yMm: Number(e.target.value),
                                })
                              }
                              className="field-input mt-1 font-mono text-xs min-h-8 py-1"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Width + Alignment */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex justify-between font-medium text-ink mb-1">
                          <span>Physical width</span>
                          <span className="text-muted tabular-nums">
                            {diag.widthMm} / {maxWidthMm} mm
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={12}
                            max={maxWidthMm}
                            value={Math.min(diag.widthMm, maxWidthMm)}
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                widthMm: Number(e.target.value),
                              })
                            }
                            className="flex-1 accent-[var(--color-accent)]"
                          />
                          <input
                            type="number"
                            min={10}
                            max={maxWidthMm}
                            value={diag.widthMm}
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                widthMm: Number(e.target.value),
                              })
                            }
                            className="field-input w-16 font-mono text-xs text-right min-h-8 py-1"
                          />
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {widthPresets.map((presetMm) => (
                            <button
                              key={presetMm}
                              type="button"
                              onClick={() =>
                                updateDiagram(diag.id, { widthMm: presetMm })
                              }
                              className={`rounded border px-1.5 py-0.5 text-[11px] tabular-nums transition-colors duration-150 ${diag.widthMm === presetMm
                                  ? "border-ink bg-ink text-surface"
                                  : "border-rule bg-paper text-ink-2 hover:border-ink-2"
                                }`}
                            >
                              {presetMm}mm
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="block font-medium text-ink mb-1">
                          Alignment
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {(
                            [
                              { val: "left", icon: AlignLeft, label: "Left" },
                              {
                                val: "center",
                                icon: AlignCenter,
                                label: "Center",
                              },
                              { val: "right", icon: AlignRight, label: "Right" },
                            ] as Array<{
                              val: DiagramAlignment;
                              icon: React.ComponentType<{ className?: string }>;
                              label: string;
                            }>
                          ).map(({ val, icon: Icon, label }) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                updateDiagram(diag.id, { alignment: val })
                              }
                              className={`flex items-center justify-center gap-1 rounded border py-1.5 font-medium transition-colors duration-150 ${diag.alignment === val
                                  ? "border-ink bg-ink text-surface"
                                  : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                                }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* 4-Side Millimeter Margins */}
                    <div>
                      <span className="block font-medium text-ink mb-1">
                        Margins (mm)
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {(
                          [
                            ["marginTopMm", "Top"],
                            ["marginBottomMm", "Bottom"],
                            ["marginLeftMm", "Left"],
                            ["marginRightMm", "Right"],
                          ] as const
                        ).map(([field, label]) => (
                          <label key={field} className="block">
                            <span className="text-muted">{label}</span>
                            <input
                              type="number"
                              step={0.5}
                              min={-10}
                              max={40}
                              value={diag[field]}
                              onChange={(e) =>
                                updateDiagram(diag.id, {
                                  [field]: Number(e.target.value),
                                })
                              }
                              className="field-input mt-0.5 font-mono text-xs min-h-8 py-1"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Scanned Past Paper Cleanup */}
                    <div className="well p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 font-medium text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={diag.multiplyBlend}
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                multiplyBlend: e.target.checked,
                              })
                            }
                            className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                          />
                          Multiply blend (removes grey scan background)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updateDiagram(diag.id, {
                              brightness: 100,
                              contrast: 100,
                              multiplyBlend: true,
                            })
                          }
                          className="inline-flex items-center gap-1 text-muted hover:text-ink"
                        >
                          <RotateCcw className="h-3 w-3" /> Reset
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-muted tabular-nums">
                            <span>Brightness</span>
                            <span className="font-mono">{diag.brightness}%</span>
                          </div>
                          <input
                            type="range"
                            min={60}
                            max={150}
                            value={diag.brightness}
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                brightness: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--color-accent)]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-muted tabular-nums">
                            <span>Contrast</span>
                            <span className="font-mono">{diag.contrast}%</span>
                          </div>
                          <input
                            type="range"
                            min={60}
                            max={200}
                            value={diag.contrast}
                            onChange={(e) =>
                              updateDiagram(diag.id, {
                                contrast: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--color-accent)]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
