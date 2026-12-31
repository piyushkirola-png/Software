import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  PackageX,
  Plus,
  X,
  ArrowUp,
  ArrowDown,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Trash2,
} from "lucide-react";
import Button from "../../../components/ui/Button";
import Reveal from "../../../components/animations/Reveal";
import ImageUploader from "../../../components/ui/ImageUploader";
import { useAuthContext } from "../../../lib/AuthContext";
import {
  useAdminProducts,
  useAdminCategories,
} from "../../../api/queries/useAdmin";
import {
  useCreateProduct,
  useUpdateProduct,
} from "../../../api/mutations/adminMutations";
import { ProductRequest } from "../../../api/services/adminService";
import { getErrorMessage } from "../../../lib/api-client";
import { DescriptionSection } from "../../../types/product";

const EMPTY: ProductRequest = {
  categoryId: 0,
  title: "",
  price: 0,
  hasVariants: false,
  isFeatured: false,
  isActive: true,
};

const LICENSE_OPTIONS = ["1 User", "2 User", "3 User", "5 User", "10 User"];
const DURATION_OPTIONS = ["1 Year", "3 Year"];

const REQUIREMENT_LABELS = [
  "Processor",
  "RAM",
  "Storage",
  "Connectivity",
  "Ethernet Adapter",
  "UEFI",
  "Secure Boot",
  "OS Support",
];

const SECTION_TYPES: {
  value: DescriptionSection["type"];
  label: string;
  badgeClass: string;
}[] = [
    { value: "intro", label: "Intro", badgeClass: "bg-brand/10 text-brand" },
    {
      value: "features",
      label: "Key Features",
      badgeClass: "bg-warning/10 text-warning",
    },
    {
      value: "requirements",
      label: "System Requirements",
      badgeClass: "bg-success/10 text-success",
    },
    {
      value: "guide",
      label: "Activation Guide",
      badgeClass: "bg-navy/10 text-navy",
    },
  ];

function tryParseSections(
  raw: string | null | undefined,
): DescriptionSection[] | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed as DescriptionSection[];
    return null;
  } catch {
    return null;
  }
}

function makeEmptySection(type: DescriptionSection["type"]): DescriptionSection {
  switch (type) {
    case "intro":
      return { type: "intro", title: "", body: "" };
    case "features":
      return {
        type: "features",
        heading: "",
        items: [{ title: "", body: "" }],
      };
    case "requirements":
      return {
        type: "requirements",
        heading: "",
        intro: "",
        items: [{ label: "", value: "" }],
      };
    case "guide":
      return { type: "guide", heading: "", steps: [""] };
  }
}

function validateSections(sections: DescriptionSection[]): string {
  if (sections.length === 0)
    return "Please add at least one description section.";
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const label = `Section ${i + 1} (${s.type})`;
    if (s.type === "intro") {
      if (!s.title.trim()) return `${label}: Title is required.`;
      if (!s.body.trim()) return `${label}: Body is required.`;
    } else if (s.type === "features") {
      if (!s.heading.trim()) return `${label}: Heading is required.`;
      if (s.items.length === 0) return `${label}: Add at least one feature.`;
      for (let j = 0; j < s.items.length; j++) {
        const it = s.items[j];
        if (!it.title.trim())
          return `${label}: Feature ${j + 1} title is required.`;
        if (!it.body.trim())
          return `${label}: Feature ${j + 1} description is required.`;
      }
    } else if (s.type === "requirements") {
      if (!s.heading.trim()) return `${label}: Heading is required.`;
      if (!s.intro.trim()) return `${label}: Intro line is required.`;
      if (s.items.length === 0)
        return `${label}: Add at least one requirement.`;
      for (let j = 0; j < s.items.length; j++) {
        const it = s.items[j];
        if (!it.label.trim())
          return `${label}: Requirement ${j + 1} label is required.`;
        if (!it.value.trim())
          return `${label}: Requirement ${j + 1} value is required.`;
      }
    } else if (s.type === "guide") {
      if (!s.heading.trim()) return `${label}: Heading is required.`;
      if (s.steps.length === 0) return `${label}: Add at least one step.`;
      for (let j = 0; j < s.steps.length; j++) {
        if (!s.steps[j].trim())
          return `${label}: Step ${j + 1} cannot be empty.`;
      }
    }
  }
  return "";
}

function sectionSummary(s: DescriptionSection): string {
  if (s.type === "intro") return s.title || "Untitled intro";
  if (s.type === "features") return s.heading || "Untitled features";
  if (s.type === "requirements") return s.heading || "Untitled requirements";
  if (s.type === "guide") return s.heading || "Untitled guide";
  return "";
}

export default function ProductForm() {
  const { id } = useParams<{ id?: string }>();
  const nav = useNavigate();
  const { showToast } = useAuthContext();

  const isEdit = !!id;
  const numericId = id ? Number(id) : undefined;

  const { data: categories = [] } = useAdminCategories();

  const { data: listData, isLoading: listLoading } = useAdminProducts(
    0,
    500,
    "",
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    "newest",
  );

  const editing = useMemo(() => {
    if (!isEdit || !listData?.content) return null;
    return listData.content.find((p) => p.id === numericId) || null;
  }, [isEdit, listData, numericId]);

  const create = useCreateProduct();
  const update = useUpdateProduct();

  const [form, setForm] = useState<ProductRequest>(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [prefilled, setPrefilled] = useState(false);

  const [descMode, setDescMode] = useState<"sections" | "legacy">("sections");
  const [sections, setSections] = useState<DescriptionSection[]>([]);
  const [legacyText, setLegacyText] = useState("");
  const [addType, setAddType] =
    useState<DescriptionSection["type"] | "">("");

  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const [customLabelFlags, setCustomLabelFlags] = useState<
    Record<string, boolean>
  >({});

  const usedTypes = useMemo(
    () => new Set(sections.map((s) => s.type)),
    [sections],
  );
  const availableTypes = useMemo(
    () => SECTION_TYPES.filter((t) => !usedTypes.has(t.value)),
    [usedTypes],
  );
  const allTypesAdded = availableTypes.length === 0;

  useEffect(() => {
    if (allTypesAdded) {
      if (addType !== "") setAddType("");
      return;
    }
    const stillValid = availableTypes.some((t) => t.value === addType);
    if (!stillValid) {
      setAddType(availableTypes[0].value);
    }
  }, [availableTypes, allTypesAdded, addType]);

  useEffect(() => {
    if (!isEdit) return;
    if (!editing || prefilled) return;

    setForm({
      categoryId: editing.categoryId,
      title: editing.title,
      slug: editing.slug,
      description: editing.description || "",
      shortDescription: editing.shortDescription || "",
      seoKeywords: editing.seoKeywords || "",
      mrp: editing.mrp ?? undefined,
      price: editing.price,
      thumbnailUrl: editing.thumbnailUrl || "",
      licenseType: editing.licenseType || "",
      activationType: editing.activationType || "",
      hasVariants: editing.hasVariants,
      stockQuantity: editing.stockQuantity ?? 0,
      isFeatured: editing.isFeatured,
      isActive: editing.isActive,
      displayOrder: editing.displayOrder ?? 0,
      images: editing.images || [],
    });

    const parsed = tryParseSections(editing.description);
    if (parsed) {
      setDescMode("sections");
      setSections(parsed);
      setLegacyText("");
      setOpenIdx(parsed.length > 0 ? 0 : null);

      const flags: Record<string, boolean> = {};
      parsed.forEach((s, sIdx) => {
        if (s.type === "requirements") {
          s.items.forEach((it, iIdx) => {
            if (it.label && !REQUIREMENT_LABELS.includes(it.label)) {
              flags[`${sIdx}-${iIdx}`] = true;
            }
          });
        }
      });
      setCustomLabelFlags(flags);
    } else if (
      editing.description &&
      editing.description.trim().length > 0
    ) {
      setDescMode("legacy");
      setLegacyText(editing.description);
      setSections([]);
      setOpenIdx(null);
      setCustomLabelFlags({});
    } else {
      setDescMode("sections");
      setSections([]);
      setLegacyText("");
      setOpenIdx(null);
      setCustomLabelFlags({});
    }

    setPrefilled(true);
  }, [isEdit, editing, prefilled]);

  useEffect(() => {
    if (isEdit) return;
    if (form.categoryId === 0 && categories.length > 0) {
      setForm((f) => ({ ...f, categoryId: categories[0].id }));
    }
  }, [isEdit, categories, form.categoryId]);

  const updateField = (k: keyof ProductRequest, v: any) =>
    setForm((f) => ({ ...f, [k]: v }));

  const addSection = () => {
    if (!addType || allTypesAdded) return;
    const next = [...sections, makeEmptySection(addType)];
    setSections(next);
    setOpenIdx(next.length - 1);
  };

  const removeSection = (idx: number) => {
    setSections((prev) => prev.filter((_, i) => i !== idx));
    setOpenIdx((cur) => {
      if (cur === null) return null;
      if (cur === idx) return null;
      if (cur > idx) return cur - 1;
      return cur;
    });
    setCustomLabelFlags((prev) => {
      const next: Record<string, boolean> = {};
      Object.entries(prev).forEach(([key, val]) => {
        const [sIdx, iIdx] = key.split("-").map(Number);
        if (sIdx === idx) return;
        if (sIdx > idx) next[`${sIdx - 1}-${iIdx}`] = val;
        else next[key] = val;
      });
      return next;
    });
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    setSections((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setOpenIdx((cur) => {
      if (cur === null) return null;
      if (cur === idx) return idx + dir;
      if (cur === idx + dir) return idx;
      return cur;
    });
  };

  const updateSection = (idx: number, patch: Partial<DescriptionSection>) => {
    setSections((prev) =>
      prev.map((s, i) =>
        i === idx ? ({ ...s, ...patch } as DescriptionSection) : s,
      ),
    );
  };

  const addFeatureItem = (sIdx: number) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "features") return s;
        return { ...s, items: [...s.items, { title: "", body: "" }] };
      }),
    );
  };
  const removeFeatureItem = (sIdx: number, iIdx: number) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "features") return s;
        return { ...s, items: s.items.filter((_, j) => j !== iIdx) };
      }),
    );
  };
  const updateFeatureItem = (
    sIdx: number,
    iIdx: number,
    patch: { title?: string; body?: string },
  ) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "features") return s;
        return {
          ...s,
          items: s.items.map((it, j) =>
            j === iIdx ? { ...it, ...patch } : it,
          ),
        };
      }),
    );
  };

  const addReqItem = (sIdx: number) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "requirements") return s;
        return { ...s, items: [...s.items, { label: "", value: "" }] };
      }),
    );
  };
  const removeReqItem = (sIdx: number, iIdx: number) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "requirements") return s;
        return { ...s, items: s.items.filter((_, j) => j !== iIdx) };
      }),
    );
    setCustomLabelFlags((prev) => {
      const next = { ...prev };
      delete next[`${sIdx}-${iIdx}`];
      Object.keys(next).forEach((key) => {
        const [sI, iI] = key.split("-").map(Number);
        if (sI === sIdx && iI > iIdx) {
          next[`${sI}-${iI - 1}`] = next[key];
          delete next[key];
        }
      });
      return next;
    });
  };
  const updateReqItem = (
    sIdx: number,
    iIdx: number,
    patch: { label?: string; value?: string },
  ) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "requirements") return s;
        return {
          ...s,
          items: s.items.map((it, j) =>
            j === iIdx ? { ...it, ...patch } : it,
          ),
        };
      }),
    );
  };

  const addGuideStep = (sIdx: number) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "guide") return s;
        return { ...s, steps: [...s.steps, ""] };
      }),
    );
  };
  const removeGuideStep = (sIdx: number, iIdx: number) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "guide") return s;
        return { ...s, steps: s.steps.filter((_, j) => j !== iIdx) };
      }),
    );
  };
  const updateGuideStep = (sIdx: number, iIdx: number, val: string) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx || s.type !== "guide") return s;
        return {
          ...s,
          steps: s.steps.map((st, j) => (j === iIdx ? val : st)),
        };
      }),
    );
  };

  const convertLegacyToSections = () => {
    const body = legacyText.trim();
    setSections([{ type: "intro", title: "", body: body || "" }]);
    setDescMode("sections");
    setLegacyText("");
    setOpenIdx(0);
  };

  const save = async () => {
    setError("");
    if (!form.categoryId) return setError("Please select a category");
    if (!form.title.trim()) return setError("Title is required");
    if (!form.price || form.price <= 0)
      return setError("Price must be greater than 0");

    let descriptionToSave = "";

    if (descMode === "sections") {
      const v = validateSections(sections);
      if (v) return setError(v);
      descriptionToSave = JSON.stringify(sections);
    } else {
      descriptionToSave = legacyText;
    }

    const payload: ProductRequest = {
      ...form,
      description: descriptionToSave,
    };

    setSaving(true);
    try {
      if (isEdit && numericId) {
        await update.mutateAsync({ id: numericId, data: payload });
        showToast("Product updated");
      } else {
        await create.mutateAsync(payload);
        showToast("Product created");
      }
      nav("/admin/products");
    } catch (e) {
      const msg = getErrorMessage(e);
      setError(msg);
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

  if (isEdit && listLoading && !prefilled) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand mx-auto" />
      </div>
    );
  }

  if (isEdit && !listLoading && !editing) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
        <PackageX className="h-8 w-8 text-gray-300 mx-auto mb-3" />
        <h2 className="text-base font-bold text-navy mb-1">
          Product not found
        </h2>
        <p className="text-sm text-muted mb-4">
          The product you're trying to edit doesn't exist or was removed.
        </p>
        <Link to="/admin/products">
          <Button variant="outline">
            <ArrowLeft size={16} /> Back to Products
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => nav("/admin/products")}
            className="w-9 h-9 rounded-lg border border-gray-200 hover:bg-gray-50 flex items-center justify-center text-navy transition"
            aria-label="Back"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-navy">
              {isEdit ? "Edit Product" : "Add Product"}
            </h1>
            <p className="text-muted mt-1 text-sm">
              {isEdit ? "Update product details" : "Create a new product"}
            </p>
          </div>
        </div>
      </div>

      <Reveal>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 lg:p-8 space-y-4">
          {/* Category + Title */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Category
              </label>
              <select
                value={form.categoryId}
                onChange={(e) =>
                  updateField("categoryId", Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              >
                <option value={0}>— Select —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Title
              </label>
              <input
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder="Windows 11 Pro License"
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Prices + Slug */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Cutted Price (₹)
              </label>
              <input
                type="number"
                value={form.mrp ?? ""}
                onChange={(e) =>
                  updateField(
                    "mrp",
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
                placeholder="1000"
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Price (₹)
              </label>
              <input
                type="number"
                value={form.price ?? ""}
                onChange={(e) =>
                  updateField(
                    "price",
                    e.target.value ? Number(e.target.value) : 0,
                  )
                }
                placeholder="500"
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Slug
              </label>
              <input
                value={form.slug || ""}
                onChange={(e) => updateField("slug", e.target.value)}
                placeholder="windows-11-pro"
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Short Description */}
          <div>
            <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
              Short Description
            </label>
            <p className="text-[10px] text-muted mb-1">
              One line = one bullet on the product page.
            </p>
            <textarea
              value={form.shortDescription || ""}
              onChange={(e) =>
                updateField("shortDescription", e.target.value)
              }
              rows={8}
              placeholder={`The product key will be sent to your email address instantly after payment.\nYou will receive official download links, and installation instructions.\nThis key will activate Windows 11 Pro on one PC.`}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand resize-none overflow-y-auto"
            />
          </div>

          {/* Full Description */}
          <div className="border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <label className="block text-[10px] font-bold text-navy uppercase tracking-wider">
                  Full Description
                </label>
                <p className="text-[10px] text-muted mt-0.5">
                  Add structured sections. All fields required.
                </p>
              </div>
              {descMode === "legacy" && (
                <button
                  type="button"
                  onClick={convertLegacyToSections}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-brand hover:underline"
                >
                  <Sparkles size={11} /> Convert to Sections Builder
                </button>
              )}
            </div>

            {descMode === "legacy" ? (
              <div className="space-y-2">
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[10px] text-amber-700">
                  This product uses the old plain-text description. You can
                  keep it as-is, or click "Convert to Sections Builder" to
                  split it into structured sections.
                </div>
                <textarea
                  value={legacyText}
                  onChange={(e) => setLegacyText(e.target.value)}
                  rows={10}
                  placeholder="Legacy description (plain text or HTML)..."
                  className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand resize-none overflow-y-auto"
                />
              </div>
            ) : (
              <div className="space-y-2">
                {/* Add Section toolbar */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-soft border border-gray-100 px-3 py-2.5">
                  <span className="text-[10px] font-bold text-navy uppercase tracking-wider">
                    Add Section:
                  </span>

                  {allTypesAdded ? (
                    <span className="text-[11px] font-semibold text-muted italic">
                      All section types added
                    </span>
                  ) : (
                    <>
                      <select
                        value={addType}
                        onChange={(e) =>
                          setAddType(
                            e.target.value as DescriptionSection["type"],
                          )
                        }
                        className="px-2 py-1 border border-gray-200 rounded-lg text-xs text-navy bg-white focus:outline-none focus:border-brand"
                      >
                        {availableTypes.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={addSection}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 bg-brand hover:bg-brand-dark text-white text-xs font-bold transition"
                      >
                        <Plus size={12} /> Add Section
                      </button>
                    </>
                  )}
                </div>

                {sections.length === 0 && (
                  <div className="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center text-[11px] text-muted">
                    No sections yet. Pick a type above and click{" "}
                    <b>Add Section</b>.
                  </div>
                )}

                {/* Section cards */}
                <div className="space-y-2">
                  {sections.map((s, idx) => {
                    const meta = SECTION_TYPES.find(
                      (t) => t.value === s.type,
                    )!;
                    const isOpen = openIdx === idx;
                    const summary = sectionSummary(s);

                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-gray-200 bg-white overflow-hidden"
                      >
                        <div className="flex items-center gap-2 px-3 py-2 bg-soft/40">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenIdx(isOpen ? null : idx)
                            }
                            className="flex items-center gap-2 flex-1 min-w-0 text-left"
                          >
                            {isOpen ? (
                              <ChevronDown
                                size={14}
                                className="text-muted shrink-0"
                              />
                            ) : (
                              <ChevronRight
                                size={14}
                                className="text-muted shrink-0"
                              />
                            )}
                            <span
                              className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-xs text-navy truncate">
                              {summary}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveSection(idx, -1)}
                              disabled={idx === 0}
                              className="w-6 h-6 rounded hover:bg-white text-navy flex items-center justify-center disabled:opacity-30 transition"
                              aria-label="Move up"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSection(idx, 1)}
                              disabled={idx === sections.length - 1}
                              className="w-6 h-6 rounded hover:bg-white text-navy flex items-center justify-center disabled:opacity-30 transition"
                              aria-label="Move down"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSection(idx)}
                              className="w-6 h-6 rounded hover:bg-red-50 text-red-600 flex items-center justify-center transition"
                              aria-label="Delete section"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="px-3 py-3 space-y-2.5 border-t border-gray-100">
                            {s.type === "intro" && (
                              <>
                                <div>
                                  <label className="block text-[10px] font-bold text-navy mb-0.5 uppercase tracking-wider">
                                    Title
                                  </label>
                                  <input
                                    value={s.title}
                                    onChange={(e) =>
                                      updateSection(idx, {
                                        title: e.target.value,
                                      })
                                    }
                                    placeholder="Windows 11 Pro – License Key"
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-navy mb-0.5 uppercase tracking-wider">
                                    Body
                                  </label>
                                  <textarea
                                    value={s.body}
                                    onChange={(e) =>
                                      updateSection(idx, {
                                        body: e.target.value,
                                      })
                                    }
                                    rows={3}
                                    placeholder="Unlock the full potential of your PC..."
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand resize-none overflow-y-auto"
                                  />
                                </div>
                              </>
                            )}

                            {s.type === "features" && (
                              <>
                                <div>
                                  <label className="block text-[10px] font-bold text-navy mb-0.5 uppercase tracking-wider">
                                    Heading
                                  </label>
                                  <input
                                    value={s.heading}
                                    onChange={(e) =>
                                      updateSection(idx, {
                                        heading: e.target.value,
                                      })
                                    }
                                    placeholder="Key Features of Windows 11 Pro"
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
                                  />
                                </div>

                                <div className="space-y-2">
                                  {s.items.map((it, iIdx) => (
                                    <div
                                      key={iIdx}
                                      className="rounded-lg border border-gray-200 bg-soft/30 p-2.5 space-y-2"
                                    >
                                      <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                                          Feature {iIdx + 1}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            removeFeatureItem(idx, iIdx)
                                          }
                                          disabled={s.items.length === 1}
                                          className="w-6 h-6 rounded hover:bg-red-50 text-red-600 flex items-center justify-center disabled:opacity-30"
                                          aria-label="Delete feature"
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      </div>
                                      <input
                                        value={it.title}
                                        onChange={(e) =>
                                          updateFeatureItem(idx, iIdx, {
                                            title: e.target.value,
                                          })
                                        }
                                        placeholder="Perpetual License"
                                        className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand bg-white"
                                      />
                                      <textarea
                                        value={it.body}
                                        onChange={(e) =>
                                          updateFeatureItem(idx, iIdx, {
                                            body: e.target.value,
                                          })
                                        }
                                        rows={2}
                                        placeholder="One-time activation on a single device..."
                                        className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand resize-none overflow-y-auto bg-white"
                                      />
                                    </div>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => addFeatureItem(idx)}
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-brand hover:underline"
                                  >
                                    <Plus size={11} /> Add Feature
                                  </button>
                                </div>
                              </>
                            )}

                            {s.type === "requirements" && (
                              <>
                                <div>
                                  <label className="block text-[10px] font-bold text-navy mb-0.5 uppercase tracking-wider">
                                    Heading
                                  </label>
                                  <input
                                    value={s.heading}
                                    onChange={(e) =>
                                      updateSection(idx, {
                                        heading: e.target.value,
                                      })
                                    }
                                    placeholder="System Requirements"
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-navy mb-0.5 uppercase tracking-wider">
                                    Intro
                                  </label>
                                  <input
                                    value={s.intro}
                                    onChange={(e) =>
                                      updateSection(idx, {
                                        intro: e.target.value,
                                      })
                                    }
                                    placeholder="Minimum requirements for installing..."
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
                                  />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {s.items.map((it, iIdx) => {
                                    const flagKey = `${idx}-${iIdx}`;
                                    const isCustom =
                                      customLabelFlags[flagKey] ||
                                      (it.label !== "" &&
                                        !REQUIREMENT_LABELS.includes(
                                          it.label,
                                        ));

                                    return (
                                      <div
                                        key={iIdx}
                                        className="rounded-lg border border-gray-200 bg-soft/30 p-2.5 space-y-2"
                                      >
                                        <div className="flex items-center justify-between">
                                          <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                                            Item {iIdx + 1}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              removeReqItem(idx, iIdx)
                                            }
                                            disabled={s.items.length === 1}
                                            className="w-6 h-6 rounded hover:bg-red-50 text-red-600 flex items-center justify-center disabled:opacity-30"
                                            aria-label="Delete requirement"
                                          >
                                            <Trash2 size={11} />
                                          </button>
                                        </div>

                                        {!isCustom ? (
                                          <select
                                            value={
                                              REQUIREMENT_LABELS.includes(
                                                it.label,
                                              )
                                                ? it.label
                                                : ""
                                            }
                                            onChange={(e) => {
                                              const v = e.target.value;
                                              if (v === "__custom__") {
                                                setCustomLabelFlags(
                                                  (prev) => ({
                                                    ...prev,
                                                    [flagKey]: true,
                                                  }),
                                                );
                                                updateReqItem(idx, iIdx, {
                                                  label: "",
                                                });
                                              } else {
                                                updateReqItem(idx, iIdx, {
                                                  label: v,
                                                });
                                              }
                                            }}
                                            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand bg-white"
                                          >
                                            <option value="">
                                              — Select label —
                                            </option>
                                            {REQUIREMENT_LABELS.map((l) => (
                                              <option key={l} value={l}>
                                                {l}
                                              </option>
                                            ))}
                                            <option value="__custom__">
                                              + Custom…
                                            </option>
                                          </select>
                                        ) : (
                                          <div className="flex items-center gap-1">
                                            <input
                                              value={it.label}
                                              onChange={(e) =>
                                                updateReqItem(idx, iIdx, {
                                                  label: e.target.value,
                                                })
                                              }
                                              placeholder="Custom label"
                                              className="flex-1 px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand bg-white"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setCustomLabelFlags(
                                                  (prev) => {
                                                    const next = {
                                                      ...prev,
                                                    };
                                                    delete next[flagKey];
                                                    return next;
                                                  },
                                                );
                                                updateReqItem(idx, iIdx, {
                                                  label: "",
                                                });
                                              }}
                                              className="w-7 h-7 rounded-lg hover:bg-gray-100 text-muted flex items-center justify-center"
                                              aria-label="Back to dropdown"
                                              title="Back to dropdown"
                                            >
                                              <X size={11} />
                                            </button>
                                          </div>
                                        )}

                                        <textarea
                                          value={it.value}
                                          onChange={(e) =>
                                            updateReqItem(idx, iIdx, {
                                              value: e.target.value,
                                            })
                                          }
                                          rows={2}
                                          placeholder="1 GHz or faster with 2 or more cores..."
                                          className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand resize-none overflow-y-auto bg-white"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => addReqItem(idx)}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-brand hover:underline"
                                >
                                  <Plus size={11} /> Add Requirement
                                </button>
                              </>
                            )}

                            {s.type === "guide" && (
                              <>
                                <div>
                                  <label className="block text-[10px] font-bold text-navy mb-0.5 uppercase tracking-wider">
                                    Heading
                                  </label>
                                  <input
                                    value={s.heading}
                                    onChange={(e) =>
                                      updateSection(idx, {
                                        heading: e.target.value,
                                      })
                                    }
                                    placeholder="Activation Guide"
                                    className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
                                  />
                                </div>

                                <div className="space-y-2">
                                  {s.steps.map((step, iIdx) => (
                                    <div
                                      key={iIdx}
                                      className="flex items-start gap-2"
                                    >
                                      <span className="w-6 h-6 shrink-0 rounded-full bg-navy text-white text-[10px] font-bold flex items-center justify-center mt-1.5">
                                        {iIdx + 1}
                                      </span>
                                      <input
                                        value={step}
                                        onChange={(e) =>
                                          updateGuideStep(
                                            idx,
                                            iIdx,
                                            e.target.value,
                                          )
                                        }
                                        placeholder="Go to Settings > Update & Security > Activation."
                                        className="flex-1 px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeGuideStep(idx, iIdx)
                                        }
                                        disabled={s.steps.length === 1}
                                        className="w-7 h-7 rounded-lg hover:bg-red-50 text-red-600 flex items-center justify-center disabled:opacity-30 mt-1"
                                        aria-label="Delete step"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => addGuideStep(idx)}
                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-brand hover:underline"
                                  >
                                    <Plus size={11} /> Add Step
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Thumbnail */}
          <div className="grid grid-cols-1">
            <ImageUploader
              label="Thumbnail"
              value={form.thumbnailUrl || ""}
              onChange={(url) => updateField("thumbnailUrl", url)}
            />
          </div>

          {/* License + Duration + Display Order */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                License Type
              </label>
              <select
                value={form.licenseType || ""}
                onChange={(e) => updateField("licenseType", e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              >
                <option value="">— Select —</option>
                {LICENSE_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Duration
              </label>
              <select
                value={form.activationType || ""}
                onChange={(e) => updateField("activationType", e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              >
                <option value="">— Select —</option>
                {DURATION_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-navy mb-1 uppercase tracking-wider">
                Display Order
              </label>
              <input
                type="number"
                value={form.displayOrder ?? 0}
                onChange={(e) =>
                  updateField("displayOrder", Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              {
                key: "hasVariants",
                label: "Variants",
                activeColor: "bg-brand",
                borderColor: "border-brand/30 bg-brand/5",
                textColor: "text-brand",
              },
              {
                key: "isFeatured",
                label: "Featured",
                activeColor: "bg-warning",
                borderColor: "border-warning/30 bg-warning/5",
                textColor: "text-warning",
              },
              {
                key: "isActive",
                label: "Active",
                activeColor: "bg-success",
                borderColor: "border-success/30 bg-success/5",
                textColor: "text-success",
              },
            ].map((t) => {
              const val = !!(form as any)[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => updateField(t.key as any, !val)}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition ${val ? t.borderColor : "border-gray-200 bg-gray-50"
                    }`}
                >
                  <span
                    className={`relative inline-flex h-3.5 w-6 items-center rounded-full transition ${val ? t.activeColor : "bg-gray-300"
                      }`}
                  >
                    <span
                      className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white shadow transition ${val ? "translate-x-[12px]" : "translate-x-0.5"
                        }`}
                    />
                  </span>
                  <span
                    className={`text-[10px] font-bold ${val ? t.textColor : "text-muted"
                      }`}
                  >
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[10px] text-red-600">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => nav("/admin/products")}
              disabled={saving}
              className="w-full rounded-xl px-5 py-2.5 border border-gray-200 text-navy text-sm font-bold hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 transition-colors disabled:opacity-60"
            >
              Cancel
            </button>
            <Button onClick={save} loading={saving} fullWidth>
              {isEdit ? "Update Product" : "Create Product"}
            </Button>
          </div>
        </div>
      </Reveal>
    </div>
  );
}