import { useMemo, useRef, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Key,
  Copy,
  CheckCircle,
  Loader2,
  AlertCircle,
  Download,
  Package,
  Filter,
  RefreshCw,
  X,
} from "lucide-react";
import Reveal from "../../../components/animations/Reveal";
import { useMyKeys } from "../../../api/queries/useKeys";
import { resolveImageUrl } from "../../../lib/upload";
import { notify } from "../../../components/ui/toast";

export default function LicenseKeys() {
  const {
    data: keys = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useMyKeys();
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [filterOpen, setFilterOpen] = useState(false);
  const [filterProduct, setFilterProduct] = useState<string>("ALL");
  const [filterKeyQuery, setFilterKeyQuery] = useState<string>("");
  const [draftProduct, setDraftProduct] = useState<string>("ALL");
  const [draftKeyQuery, setDraftKeyQuery] = useState<string>("");

  const filterRef = useRef<HTMLDivElement>(null);

  const userProducts = useMemo(() => {
    const seen = new Map<
      string,
      { title: string; thumbnail?: string | null }
    >();
    keys.forEach((k) => {
      if (!seen.has(k.productTitle)) {
        seen.set(k.productTitle, {
          title: k.productTitle,
          thumbnail: k.productThumbnailUrl,
        });
      }
    });
    return Array.from(seen.values()).sort((a, b) =>
      a.title.localeCompare(b.title),
    );
  }, [keys]);

  // Filtered keys
  const filteredKeys = useMemo(() => {
    let list = keys;
    if (filterProduct !== "ALL") {
      list = list.filter((k) => k.productTitle === filterProduct);
    }
    if (filterKeyQuery.trim()) {
      const q = filterKeyQuery.trim().toLowerCase();
      list = list.filter((k) =>
        k.licenseKey.toLowerCase().includes(q),
      );
    }
    return list;
  }, [keys, filterProduct, filterKeyQuery]);

  const hasActiveFilters =
    filterProduct !== "ALL" || filterKeyQuery.trim() !== "";

  // Click outside closes filter dropdown
  useEffect(() => {
    if (!filterOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        filterRef.current &&
        !filterRef.current.contains(e.target as Node)
      ) {
        setFilterOpen(false);
        setDraftProduct(filterProduct);
        setDraftKeyQuery(filterKeyQuery);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFilterOpen(false);
        setDraftProduct(filterProduct);
        setDraftKeyQuery(filterKeyQuery);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [filterOpen, filterProduct, filterKeyQuery]);

  const copy = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    notify.success("License key copied");
    setTimeout(() => setCopiedId(null), 1500);
  };

  const openFilter = () => {
    setDraftProduct(filterProduct);
    setDraftKeyQuery(filterKeyQuery);
    setFilterOpen(true);
  };

  const applyFilter = () => {
    setFilterProduct(draftProduct);
    setFilterKeyQuery(draftKeyQuery);
    setFilterOpen(false);
    notify.success("Filter applied");
  };

  const clearFilter = () => {
    setDraftProduct("ALL");
    setDraftKeyQuery("");
    setFilterProduct("ALL");
    setFilterKeyQuery("");
    setFilterOpen(false);
    notify.success("Filter cleared");
  };

  const handleRefresh = async () => {
    await refetch();
    notify.success("Refreshed successfully");
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-navy">
            My Licenses &amp; Downloads
          </h1>
          <p className="text-muted mt-1 text-sm">
            See your software license keys inventory
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter */}
          <div ref={filterRef} className="relative">
            <button
              onClick={() =>
                filterOpen ? setFilterOpen(false) : openFilter()
              }
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 border text-sm font-semibold transition ${hasActiveFilters
                ? "border-brand/40 bg-brand/5 text-brand"
                : "border-gray-200 text-navy hover:bg-gray-50"
                }`}
            >
              <Filter className="h-4 w-4" />
              Filter
              {hasActiveFilters && (
                <span className="ml-0.5 h-4 w-4 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center">
                  !
                </span>
              )}
            </button>

            {filterOpen && (
              <div className="absolute right-0 mt-2 w-[360px] max-w-[90vw] bg-white rounded-2xl border border-gray-100 shadow-2xl z-50 p-4">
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

                {/* Product name */}
                <div className="mb-3">
                  <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                    Product Name
                  </label>
                  <select
                    value={draftProduct}
                    onChange={(e) => setDraftProduct(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                  >
                    <option value="ALL">All my products</option>
                    {userProducts.map((p) => (
                      <option key={p.title} value={p.title}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* License key search */}
                <div className="mb-3">
                  <label className="block text-[11px] font-semibold text-muted uppercase tracking-wider mb-1">
                    License Key
                  </label>
                  <input
                    type="text"
                    value={draftKeyQuery}
                    onChange={(e) => setDraftKeyQuery(e.target.value)}
                    placeholder="Search within my keys..."
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:border-brand"
                  />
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

          {/* Refresh */}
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
        </div>
      </div>

      {/* LOADING */}
      {isLoading && (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-brand mx-auto" />
        </div>
      )}

      {/* ERROR */}
      {isError && (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center">
          <AlertCircle className="h-7 w-7 text-danger mx-auto mb-3" />
          <p className="text-sm text-navy mb-3">
            Failed to load your licenses
          </p>
          <button
            onClick={() => refetch()}
            className="rounded-lg px-4 py-2 border border-gray-200 text-xs font-semibold text-navy hover:bg-soft"
          >
            Retry
          </button>
        </div>
      )}

      {/* EMPTY */}
      {!isLoading && !isError && keys.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <div className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-brand to-brand-light mb-4">
            <Key className="h-7 w-7 text-white" />
          </div>
          <h2 className="text-base font-bold text-navy mb-1">
            No licenses yet
          </h2>
          <p className="text-sm text-muted mb-4">
            Purchase a product to receive your key and download link.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 bg-brand hover:bg-brand-dark text-white text-sm font-semibold transition"
          >
            <Package size={14} /> Browse Products
          </Link>
        </div>
      )}

      {!isLoading &&
        !isError &&
        keys.length > 0 &&
        filteredKeys.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
            <Filter className="h-7 w-7 text-gray-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-navy">
              No keys match your filter
            </p>
            <button
              onClick={clearFilter}
              className="mt-3 text-xs font-bold text-brand hover:underline"
            >
              Clear filter
            </button>
          </div>
        )}

      {/* LIST */}
      {!isLoading && !isError && filteredKeys.length > 0 && (
        <Reveal>
          <div className="space-y-4">
            {Object.values(
              filteredKeys.reduce<Record<string, typeof filteredKeys>>(
                (acc, k) => {
                  const key = `${k.productId}-${k.variantId ?? "none"}`;
                  if (!acc[key]) acc[key] = [];
                  acc[key].push(k);
                  return acc;
                },
                {},
              ),
            ).map((group) => {
              const first = group[0];

              return (
                <div
                  key={`${first.productId}-${first.variantId ?? "none"}`}
                  className="bg-white border border-gray-100 rounded-2xl p-4 lg:p-5 hover:border-brand/20 transition"
                >
                  {/* Product row */}
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 bg-soft rounded-xl overflow-hidden shrink-0 flex items-center justify-center border border-gray-100">
                      <img
                        src={resolveImageUrl(first.productThumbnailUrl)}
                        alt={first.productTitle}
                        className="max-h-full max-w-full object-contain p-1"
                        onError={(e) => {
                          (
                            e.currentTarget as HTMLImageElement
                          ).style.display = "none";
                        }}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      {first.productSlug ? (
                        <Link
                          to={`/product/${first.productSlug}`}
                          className="font-semibold text-navy text-sm hover:text-brand line-clamp-1"
                        >
                          {first.productTitle}
                        </Link>
                      ) : (
                        <div className="font-semibold text-navy text-sm line-clamp-1">
                          {first.productTitle}
                        </div>
                      )}
                      {first.variantName && (
                        <div className="text-xs text-muted mt-0.5">
                          {first.variantName}
                        </div>
                      )}
                      <div className="text-[11px] text-muted mt-1 flex flex-wrap items-center gap-x-2">
                        {first.orderNumber && (
                          <span>
                            Order{" "}
                            <span className="font-mono font-semibold text-navy">
                              {first.orderNumber}
                            </span>
                          </span>
                        )}
                        {first.soldAt && (
                          <span>
                            •{" "}
                            {new Date(first.soldAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )}
                          </span>
                        )}
                        {group.length > 1 && (
                          <span className="text-brand font-bold">
                            • {group.length} keys
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* License keys */}
                  <div className="mt-4 bg-navy rounded-xl p-3">
                    <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <Key size={10} /> License{" "}
                      {group.length > 1 ? "Keys" : "Key"}
                    </div>
                    <div className="space-y-2">
                      {group.map((k) => (
                        <div
                          key={k.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <code className="font-mono text-xs text-white break-all">
                            {k.licenseKey}
                          </code>
                          <button
                            onClick={() => copy(k.licenseKey, k.id)}
                            className="shrink-0 inline-flex items-center gap-1 text-[11px] bg-brand hover:bg-brand-dark px-2.5 py-1.5 rounded-lg font-semibold transition text-white"
                          >
                            {copiedId === k.id ? (
                              <>
                                <CheckCircle size={11} /> Copied
                              </>
                            ) : (
                              <>
                                <Copy size={11} /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {first.orderId && (
                      <Link
                        to={`/user/orders/${first.orderId}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 text-navy text-xs font-bold px-3 py-2.5 hover:bg-gray-50 transition"
                      >
                        View Order
                      </Link>
                    )}
                    {first.productDownloadUrl ? (
                      <a
                        href={first.productDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold px-3 py-2.5 transition"
                      >
                        <Download size={12} /> Download Software
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-soft text-muted text-xs font-semibold px-3 py-2.5">
                        <Download size={12} /> Download link not provided
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      )}
    </div>
  );
}