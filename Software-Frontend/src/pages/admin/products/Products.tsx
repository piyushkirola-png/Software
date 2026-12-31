import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  PackageX,
  Filter,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
} from "lucide-react";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import Reveal from "../../../components/animations/Reveal";
import { useAuthContext } from "../../../lib/AuthContext";
import {
  useAdminProducts,
  useAdminCategories,
} from "../../../api/queries/useAdmin";
import { useDeleteProduct } from "../../../api/mutations/adminMutations";
import { Product } from "../../../types/product";
import { getErrorMessage } from "../../../lib/api-client";
import { resolveImageUrl } from "../../../lib/upload";

const LICENSE_OPTIONS = ["1 User", "2 User", "3 User", "5 User", "10 User"];

export default function AdminProducts() {
  const nav = useNavigate();
  const { showToast } = useAuthContext();
  const [page, setPage] = useState(0);
  const [filterName, setFilterName] = useState("");
  const [filterCategory, setFilterCategory] = useState<number | "ALL">("ALL");
  const [filterStatus, setFilterStatus] = useState<
    "ALL" | "active" | "inactive"
  >("ALL");
  const [filterLicense, setFilterLicense] = useState<string>("ALL");
  const [filterPriceMin, setFilterPriceMin] = useState<string>("");
  const [filterPriceMax, setFilterPriceMax] = useState<string>("");
  const [filterSort, setFilterSort] = useState<string>("newest");

  const { data, isLoading, refetch, isRefetching } = useAdminProducts(
    page,
    10,
    filterName,
    filterCategory === "ALL" ? undefined : filterCategory,
    filterStatus === "ALL" ? undefined : filterStatus,
    filterLicense === "ALL" ? undefined : filterLicense,
    filterPriceMin ? Number(filterPriceMin) : undefined,
    filterPriceMax ? Number(filterPriceMax) : undefined,
    filterSort,
  );
  const { data: categories = [] } = useAdminCategories();

  const del = useDeleteProduct();

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    product: Product | null;
  }>({ open: false, product: null });

  const [toast, setToast] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftCategory, setDraftCategory] = useState<number | "ALL">("ALL");
  const [draftStatus, setDraftStatus] = useState<"ALL" | "active" | "inactive">(
    "ALL",
  );
  const [draftLicense, setDraftLicense] = useState<string>("ALL");
  const [draftPriceMin, setDraftPriceMin] = useState<string>("");
  const [draftPriceMax, setDraftPriceMax] = useState<string>("");
  const [draftSort, setDraftSort] = useState<string>("newest");

  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!filterOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        closeFilterAndResetDrafts();
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeFilterAndResetDrafts();
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [
    filterOpen,
    filterName,
    filterCategory,
    filterStatus,
    filterLicense,
    filterPriceMin,
    filterPriceMax,
  ]);

  const products = data?.content || [];
  const totalPages = data?.totalPages || 1;
  const totalElements = data?.totalElements || 0;

  const filtered = products;
  const rangeStart = filtered.length === 0 ? 0 : page * 10 + 1;
  const rangeEnd = page * 10 + filtered.length;

  const hasFilters =
    filterName !== "" ||
    filterCategory !== "ALL" ||
    filterStatus !== "ALL" ||
    filterLicense !== "ALL" ||
    filterPriceMin !== "" ||
    filterPriceMax !== "" ||
    filterSort !== "newest";

  const licenseTypes = LICENSE_OPTIONS;

  const confirmDelete = (p: Product) => {
    setConfirmState({ open: true, product: p });
  };

  const handleDeleteConfirm = async () => {
    if (!confirmState.product) return;
    try {
      await del.mutateAsync(confirmState.product.id);
      setToast("Product deleted");
      setConfirmState({ open: false, product: null });
    } catch (e) {
      setToast(getErrorMessage(e));
      setConfirmState({ open: false, product: null });
    }
  };

  const handleRefresh = async () => {
    await refetch();
    setToast("Refreshed successfully");
  };

  const openFilter = () => {
    setDraftName(filterName);
    setDraftCategory(filterCategory);
    setDraftStatus(filterStatus);
    setDraftLicense(filterLicense);
    setDraftPriceMin(filterPriceMin);
    setDraftPriceMax(filterPriceMax);
    setDraftSort(filterSort);
    setFilterOpen(true);
  };

  const closeFilterAndResetDrafts = () => {
    setFilterOpen(false);
    setDraftName(filterName);
    setDraftCategory(filterCategory);
    setDraftStatus(filterStatus);
    setDraftLicense(filterLicense);
    setDraftPriceMin(filterPriceMin);
    setDraftPriceMax(filterPriceMax);
    setDraftSort(filterSort);
  };

  const applyFilter = () => {
    setFilterName(draftName);
    setFilterCategory(draftCategory);
    setFilterStatus(draftStatus);
    setFilterLicense(draftLicense);
    setFilterPriceMin(draftPriceMin);
    setFilterPriceMax(draftPriceMax);
    setFilterSort(draftSort);
    setPage(0);
    setFilterOpen(false);
    setToast("Filter applied");
  };

  const clearFilter = () => {
    setDraftName("");
    setDraftCategory("ALL");
    setDraftStatus("ALL");
    setDraftLicense("ALL");
    setDraftPriceMin("");
    setDraftPriceMax("");
    setDraftSort("newest");
    setFilterName("");
    setFilterCategory("ALL");
    setFilterStatus("ALL");
    setFilterLicense("ALL");
    setFilterPriceMin("");
    setFilterPriceMax("");
    setFilterSort("newest");
    setPage(0);
    setFilterOpen(false);
    setToast("Filter cleared");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-navy">Products</h1>
          <p className="text-muted mt-1 text-sm">
            Manage your software products catalog
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter */}
          <div ref={filterRef} className="relative">
            <button
              onClick={() => (filterOpen ? setFilterOpen(false) : openFilter())}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 border text-sm font-semibold transition ${hasFilters
                  ? "border-brand/40 bg-brand/5 text-brand"
                  : "border-gray-200 text-navy hover:bg-gray-50"
                }`}
            >
              <Filter className="h-4 w-4" />
              Filter
              {hasFilters && (
                <span className="ml-0.5 h-4 w-4 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center">
                  !
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-2 w-[560px] max-w-[90vw] bg-white rounded-2xl border border-gray-100 shadow-2xl z-50 p-4">
                <div className="flex items-center justify-between mb-3 pb-3 border-b border-gray-100">
                  <span className="text-xs font-bold text-navy uppercase tracking-wider">
                    Filters
                  </span>
                  <button
                    onClick={() => setFilterOpen(false)}
                    className="p-1 rounded hover:bg-gray-100 text-muted"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mb-3">
                  <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Search by product title..."
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                      Category
                    </label>
                    <select
                      value={draftCategory}
                      onChange={(e) =>
                        setDraftCategory(
                          e.target.value === "ALL"
                            ? "ALL"
                            : Number(e.target.value),
                        )
                      }
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                    >
                      <option value="ALL">All</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                      Status
                    </label>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as any)}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                    >
                      <option value="ALL">All</option>
                      <option value="active">ACTIVE</option>
                      <option value="inactive">INACTIVE</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                      License Type
                    </label>
                    <select
                      value={draftLicense}
                      onChange={(e) => setDraftLicense(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                    >
                      <option value="ALL">All</option>
                      {licenseTypes.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                      Sort By
                    </label>
                    <select
                      value={draftSort}
                      onChange={(e) => setDraftSort(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="name_asc">Name (A→Z)</option>
                      <option value="name_desc">Name (Z→A)</option>
                      <option value="price_asc">Price (Low → High)</option>
                      <option value="price_desc">Price (High → Low)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                      Min (₹)
                    </label>
                    <input
                      type="number"
                      value={draftPriceMin}
                      onChange={(e) => setDraftPriceMin(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                      Max (₹)
                    </label>
                    <input
                      type="number"
                      value={draftPriceMax}
                      onChange={(e) => setDraftPriceMax(e.target.value)}
                      placeholder="100000"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                    />
                  </div>
                </div>

                <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100">
                  <button
                    onClick={clearFilter}
                    className="flex-1 rounded-lg px-3 py-2 border border-gray-200 text-xs font-semibold text-navy hover:bg-gray-50 transition"
                  >
                    Clear
                  </button>
                  <button
                    onClick={applyFilter}
                    className="flex-1 rounded-lg px-3 py-2 bg-brand text-white text-xs font-semibold hover:bg-brand-dark transition"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleRefresh}
            disabled={isRefetching}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 border border-gray-200 text-sm font-semibold text-navy hover:bg-gray-50 disabled:opacity-60 transition"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefetching ? "animate-spin" : ""}`}
            />
            Refresh
          </button>

          <Button onClick={() => nav("/admin/products/new")}>
            <Plus size={16} /> Add Product
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-brand mx-auto" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-brand to-brand-light mb-4">
            <PackageX className="h-7 w-7 text-white" />
          </div>
          <h2 className="text-base font-bold text-navy mb-1">
            {hasFilters ? "No matching products" : "No products yet"}
          </h2>
          <p className="text-sm text-muted">
            {hasFilters
              ? "Try clearing filters."
              : 'Click "Add Product" to create your first one.'}
          </p>
        </div>
      ) : (
        <Reveal>
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-xs">
                <thead>
                  <tr className="bg-soft text-left text-[11px] uppercase tracking-wider text-muted font-semibold">
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Cutted Price</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">License</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr
                      key={p.id}
                      className="border-t border-gray-100 hover:bg-soft/50 transition"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-soft rounded-lg overflow-hidden flex items-center justify-center shrink-0">
                            <img
                              src={resolveImageUrl(p.thumbnailUrl)}
                              alt=""
                              className="max-h-full max-w-full object-contain p-0.5"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src =
                                  "https://placehold.co/40x40?text=P";
                              }}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-navy text-xs line-clamp-1 max-w-[220px]">
                              {p.title}
                            </div>
                            {p.isFeatured && (
                              <span className="text-[10px] text-brand font-bold">
                                ⭐ Featured
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {p.categoryName || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {p.mrp ? (
                          <span className="text-muted line-through">
                            ₹{p.mrp.toFixed(0)}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-navy whitespace-nowrap">
                        ₹{p.price.toFixed(0)}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {p.hasVariants ? (
                          <Badge color="blue">Variants</Badge>
                        ) : (
                          <span
                            className={
                              p.stockQuantity && p.stockQuantity > 0
                                ? "text-success font-semibold"
                                : "text-red-600"
                            }
                          >
                            {p.stockQuantity || 0}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {p.licenseType || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {p.activationType || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {p.displayOrder ?? 0}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {p.isActive ? (
                          <Badge color="green">Active</Badge>
                        ) : (
                          <Badge color="gray">Inactive</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => nav(`/admin/products/${p.id}`)}
                            className="w-8 h-8 rounded-lg hover:bg-brand/10 text-brand flex items-center justify-center"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => confirmDelete(p)}
                            className="w-8 h-8 rounded-lg hover:bg-red-50 text-red-600 flex items-center justify-center"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Reveal>
      )}

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between bg-white rounded-2xl border border-gray-100 px-4 py-3">
          <div className="text-xs text-muted">
            Showing{" "}
            <span className="font-semibold text-navy">{rangeStart}</span>
            {" – "}
            <span className="font-semibold text-navy">{rangeEnd}</span> of{" "}
            <span className="font-semibold text-navy">{totalElements}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 text-navy hover:bg-gray-50 disabled:opacity-40 transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-navy px-2">
              Page {page + 1} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 text-navy hover:bg-gray-50 disabled:opacity-40 transition"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ============ DELETE CONFIRM DIALOG ============ */}
      {createPortal(
        <AnimatePresence>
          {confirmState.open && confirmState.product && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
              onClick={() => setConfirmState({ open: false, product: null })}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-xl p-5 w-full max-w-sm shadow-2xl"
              >
                <h3 className="text-sm font-bold text-navy mb-1">
                  Delete {confirmState.product.title}?
                </h3>
                <p className="text-xs text-muted mb-5">
                  This will permanently remove the product. Cannot be undone.
                </p>
                <div className="flex gap-2.5">
                  <button
                    onClick={() =>
                      setConfirmState({ open: false, product: null })
                    }
                    disabled={del.isPending}
                    className="flex-1 rounded-lg px-4 py-2 border border-gray-200 text-navy text-xs font-semibold hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 transition-colors disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeleteConfirm}
                    disabled={del.isPending}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
                  >
                    {del.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "Delete"
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* ============ TOAST ============ */}
      {createPortal(
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -20, x: 20 }}
              animate={{ opacity: 1, y: 0, x: 0 }}
              exit={{ opacity: 0, y: -20, x: 20 }}
              className="fixed top-6 right-6 z-[9999] flex items-center gap-3 bg-white border border-success/20 shadow-xl rounded-lg px-3.5 py-2.5 max-w-xs"
            >
              <div className="p-1 rounded bg-success/10">
                <CheckCircle className="h-3.5 w-3.5 text-success" />
              </div>
              <span className="text-xs font-medium text-navy">{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}